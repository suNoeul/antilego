// 판정 함수. 본문과 원자료를 받아 "이 지명의 한글 표기가 맞는가, 본문에는 어떤 표기로 나오는가"를 낸다.
// 여기서 내는 것은 기계의 판정이다. 사람이 본문을 읽고 확인한 결과는 review.json 에 따로 둔다.
import { hangulWords, isHangul } from './hangul.mjs';
import { findAll, tailOk, MIN_CONF } from './rules.mjs';
import { nameSim, josaContaminated } from './names.mjs';
import { glossMatch, unitSim, koUnits, refForms, baseName } from './translit.mjs';
import { spanCandidates, scoreSpan } from './search.mjs';

// 문턱값. 바른 표기와 틀린 표기가 갈리는 자리를 보고 정했다(RESULT.md "문턱값").
export const SIM_OK = 0.8;        // 이 이상이면 이름이 맞다고 본다
export const SIM_WEAK = 0.65;     // 이 아래면 다른 낱말로 본다. 사이는 약한 근거
export const NAMED_MIN = 5;       // 영어 번역 10종 가운데 이만큼이 이름으로 불러야 "본문이 이름을 부르는 절"로 본다

/** 그 절을 이름으로 부른 번역의 수 (instance_types: name·people_group·partial·combined). 0..10 */
export function namedCount(verse) {
  const t = verse.inst || {};
  return Math.min(10, Math.max(t.name || 0, t.people_group || 0, t.partial || 0, t.combined || 0,
    (t.name || 0) + (t.partial || 0) + (t.combined || 0), Math.max((t.name || 0), 0) + 0));
}

/** 그 절을 사람·민족으로 부른 번역의 수 */
export const peopleCount = verse => (verse.inst?.people_group || 0);

/** 장소의 영문 이름들 (표시·뜻 대조용). */
export const englishLabels = info => [info.en.replace(/\s+\d+$/, ''), ...Object.keys(info.place.names)];

/**
 * 지금의 한글 표기 판정.
 *   ok      — 이름과 소리가 맞는다
 *   gloss   — 뜻으로 옮긴 지명이고 뜻이 맞는다 (어문 = Fish Gate)
 *   josa    — 조사가 붙어 있다 (에셈과)
 *   weak    — 소리가 어느 정도만 맞는다. 사람이 봐야 한다
 *   wrong   — 다른 낱말이다
 *   none    — 표기가 없다
 */
export function judgeKo(info) {
  const { ko, forms } = info;
  if (!ko) return { verdict: 'none', sim: 0 };
  const s = nameSim(ko, forms);
  const j = josaContaminated(ko, forms);
  const gloss = englishLabels(info).some(n => glossMatch(n, ko).all);
  if (j) return { verdict: 'josa', sim: s.sim, ref: s.ref, stem: j.stem, josa: j.josa };
  if (s.sim >= SIM_OK) return { verdict: 'ok', sim: s.sim, ref: s.ref };
  if (gloss) return { verdict: 'gloss', sim: s.sim, ref: s.ref };
  if (s.sim >= SIM_WEAK) return { verdict: 'weak', sim: s.sim, ref: s.ref };
  return { verdict: 'wrong', sim: s.sim, ref: s.ref };
}

/**
 * 성경 전체의 토막 색인: 한 어절 토막 → 그 토막이 (낱말 경계 규칙을 지키며) 나오는 절 수.
 * 흔한 낱말과 지명을 가르는 데 쓴다.
 */
export function buildSpanIndex(text) {
  const count = new Map();
  for (const t of Object.values(text)) {
    const seen = new Set();
    for (const w of hangulWords(t)) for (let k = 1; k <= w.word.length; k++) {
      if (!tailOk(w.word.slice(k))) continue;
      seen.add(w.word.slice(0, k));
    }
    for (const s of seen) count.set(s, (count.get(s) || 0) + 1);
  }
  return count;
}

/** 토막이 성경 전체에서 나오는 절 수. 두 어절 이상이면 직접 센다. */
export function globalCount(ctx, str) {
  if (!str.includes(' ')) return ctx.spanIndex.get(str) || 0;
  ctx.multiCount ||= new Map();
  if (!ctx.multiCount.has(str)) {
    let n = 0;
    for (const t of Object.values(ctx.web.text.krv)) if (t.includes(str) && findAll(t, str).length) n++;
    ctx.multiCount.set(str, n);
  }
  return ctx.multiCount.get(str);
}

/**
 * 장소의 절들에서 이름으로 볼 만한 표기를 모은다.
 * [{ text, sim, ref, verses:[osis], named, L, G, prec }]  — L: 이 장소의 절 중 이 표기가 나오는 절 수, G: 성경 전체의 절 수
 */
export function spellings(ctx, info, { minSim = SIM_WEAK, maxWords = 2 } = {}) {
  const found = new Map();
  const cache = new Map();
  const texts = [];
  for (const v of info.place.verses) {
    const t = ctx.web.text.krv[v.osis];
    if (t === undefined) continue;
    texts.push([v, t]);
    const scored = [];
    for (const c of spanCandidates(t, maxWords)) {
      let sc = cache.get(c.text);
      if (!sc) { sc = scoreSpan(c.text, info.forms, info.generics); cache.set(c.text, sc); }
      if (sc.sim >= minSim) scored.push({ ...c, ...sc });
    }
    scored.sort((a, b) => b.sim - a.sim || b.raw - a.raw || b.text.length - a.text.length || a.s - b.s);
    // 같은 자리에서는 가장 잘 맞는 토막만, 자리마다 하나씩
    const kept = [];
    for (const c of scored) if (kept.every(k => c.e <= k.s || c.s >= k.e)) kept.push(c);
    const top = kept.length ? kept[0].sim : 0;
    for (const c of kept) {
      if (c.sim < top - 0.12) break;
      if (!found.has(c.text)) found.set(c.text, { text: c.text, sim: c.sim, raw: c.raw, ref: c.ref, src: c.src, generic: c.generic });
    }
  }
  const out = [];
  for (const f of found.values()) {
    const verses = [], strong = [];
    for (const [v, t] of texts) if (findAll(t, f.text).length) { verses.push(v.osis); if (namedCount(v) >= NAMED_MIN) strong.push(v.osis); }
    const G = globalCount(ctx, f.text);
    out.push({ ...f, verses, named: strong.length, L: verses.length, G, prec: G ? verses.length / G : 0 });
  }
  const weight = f => (f.named + 0.3 * (f.L - f.named)) * f.sim * f.sim * (0.4 + 0.6 * Math.min(1, f.prec * 3));
  return out.map(f => ({ ...f, w: weight(f) })).sort((a, b) => b.w - a.w || b.sim - a.sim);
}

/** 뜻으로 옮긴 표기 후보(영문 이름의 낱말마다 GLOSS 대응이 들어 있는 토막). */
export function glossSpellings(ctx, info, { maxWords = 2 } = {}) {
  const labels = englishLabels(info).filter(n => glossMatch(n, '').words >= 1);
  const count = new Map();
  for (const v of info.place.verses) {
    const t = ctx.web.text.krv[v.osis];
    if (t === undefined) continue;
    const seen = new Set();
    for (const c of spanCandidates(t, maxWords)) if (c.text.length <= 8 && labels.some(n => glossMatch(n, c.text).all)) seen.add(c.text);
    // 가장 짧은 것(다른 토막을 포함하지 않는 것)만
    for (const s of seen) if (![...seen].some(o => o !== s && s.includes(o))) count.set(s, [...(count.get(s) || []), v.osis]);
  }
  return [...count.entries()].map(([text, verses]) => ({ text, verses, L: verses.length, G: globalCount(ctx, text) })).sort((a, b) => b.L - a.L || a.G - b.G);
}

/** 장소의 이름이 아니라 이 절에 나오는 "다른 고유명사"의 이름인지 본다. 더 잘 맞는 TIPNR 표제가 있으면 돌려준다. */
export function otherOwner(ctx, info, osis, str, own) {
  let best = null;
  for (const { rec, sub } of ctx.tix.byVerse.get(osis) || []) {
    if (info.links.some(l => l.rec === rec)) continue;
    sub.simForms ||= ctx.tipnrForms(rec, sub);
    const s = nameSim(str, sub.simForms).sim;
    if (s > own + 0.02 && s >= SIM_OK && (!best || s > best.sim)) best = { kind: rec.kind, key: rec.key, name: rec.name, sim: s };
  }
  return best;
}

/**
 * 제안 만들기(기계). 절을 가장 많이 덮는 표기를 대표로, 나머지 표기를 이형으로 둔다.
 * { ko, alt:[], covered:Set, uncovered:[osis], spell } — 찾지 못하면 ko = null
 */
export function propose(ctx, info, { minSim = SIM_OK } = {}) {
  const spell = spellings(ctx, info).filter(f => {
    if (f.sim < minSim) return false;
    if (f.text.replace(/\s/g, '').length === 1 && f.G > 40 && f.prec < 0.3) return false;    // 한 글자에 흔한 낱말
    if (f.G > 25 && f.prec < 0.05) return false;                                             // 흔한 낱말
    return f.named > 0;                                                                       // 이름으로 부른 절이 하나는 있어야 한다
  });
  const strong = new Set(info.place.verses.filter(v => namedCount(v) >= NAMED_MIN && ctx.web.text.krv[v.osis] !== undefined).map(v => v.osis));
  const left = new Set(strong), picks = [];
  const pool = [...spell];
  while (pool.length) {
    pool.sort((a, b) => gain(b, left) - gain(a, left) || b.w - a.w);
    const top = pool.shift();
    if (picks.length && gain(top, left) <= 0) break;
    if (!picks.length && top.w <= 0) break;
    picks.push(top);
    for (const v of top.verses) left.delete(v);
  }
  return { ko: picks[0]?.text ?? null, alt: picks.slice(1).map(p => p.text), picks, uncovered: [...left], strong: strong.size, spell };
}
function gain(f, left) { let n = 0; for (const v of f.verses) if (left.has(v)) n++; return n * f.sim * f.sim * (0.4 + 0.6 * Math.min(1, f.prec * 3)); }

/**
 * 소리는 맞는데 남의 이름을 빌린 표기를 찾는다. judgeKo 가 "맞다"고 하는 곳에 숨은 오류다.
 *   alias — 별칭으로만 맞고, 같은 절에 대표 이름과 훨씬 잘 맞는 다른 토막이 있다 (루스인데 `벧엘`)
 *   owner — 같은 절에 이 표기와 더 잘 맞는 다른 장소가 있고, 그 장소의 자리를 차지했다 (바라인데 `오브라`)
 * 여기 걸린다고 모두 틀린 것은 아니다(아람 = 수리아). 사람이 볼 목록이다.
 */
export function borrowedKo(ctx, info, ko = info.ko) {
  if (!ko) return null;
  const own = refForms(baseName(info.en)), mine = nameSim(ko, own).sim;
  if (mine < SIM_OK) {
    let best = null;
    for (const v of info.place.verses) {
      const t = ctx.web.text.krv[v.osis];
      if (t === undefined) continue;
      for (const c of spanCandidates(t, 2)) {
        if (c.text.replace(/\s/g, '').length < 2 || c.text.includes(ko) || ko.includes(c.text)) continue;
        const sim = scoreSpan(c.text, own, info.generics).sim;
        if (sim >= 0.88 && sim > mine + 0.2 && (!best || sim > best.sim)) best = { by: 'alias', sim, text: c.text, osis: v.osis };
      }
    }
    if (best) return best;
  }
  const all = nameSim(ko, info.forms).sim;
  for (const v of info.place.verses) for (const q of ctx.byVerse.get(v.osis) || []) {
    const o = ctx.info.get(q);
    if (q === info.id || o.ko !== ko || nameSim(ko, o.forms).sim < all + 0.05) continue;
    const t = ctx.web.text.krv[v.osis];
    const better = t && spanCandidates(t, 2).find(c => c.text !== ko && !c.text.includes(ko) && !ko.includes(c.text) && scoreSpan(c.text, own, info.generics).sim > all);
    if (better) return { by: 'owner', owner: o.en, text: better.text, osis: v.osis };
  }
  return null;
}

/** 절 본문에서 표기 주변을 잘라 보여 준다. `…앞 [표기] 뒤…` */
export function excerpt(text, s, e, pad = 14) {
  const a = Math.max(0, s - pad), b = Math.min(text.length, e + pad);
  return `${a > 0 ? '…' : ''}${text.slice(a, s)}[${text.slice(s, e)}]${text.slice(e, b)}${b < text.length ? '…' : ''}`;
}

export { MIN_CONF, isHangul, unitSim, koUnits };
