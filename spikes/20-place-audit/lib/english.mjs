// spikes/08-versions/versions.py 의 영문 밑줄 규칙을 그대로 옮긴 것. 규칙을 바꾸지 않는다.
//
// 배포된 KJV·BSB 밑줄을 다시 만들 수 있어야
//  (1) 영어 역본에서 빠진 지명의 원인을 "places.json 에 없어서"와 "본문이 이름을 안 불러서"로 가르고
//  (2) 후보를 반영했을 때 영어 밑줄이 몇 개 늘어나는지 미리 셀 수 있다.
import { tipnrForms } from './sources.mjs';
import { resolveOverlaps } from './rules.mjs';

const DISAMB = /\s+\d+$/;
const NAME_SHAPE = /^[A-Za-zÀ-ɏ’'.]+(?:[ -][A-Za-zÀ-ɏ’'.]+)*$/;
const isAlpha = c => c !== undefined && /\p{L}/u.test(c);
const startsUpper = s => { const c = s[0] || ''; return c !== c.toLowerCase() && c === c.toUpperCase(); };
const startsLower = s => { const c = s[0] || ''; return c !== c.toUpperCase() && c === c.toLowerCase(); };
const cmpLenDesc = (a, b) => b.length - a.length || (a < b ? -1 : a > b ? 1 : 0);

/** 이름으로 받아들일 꼴인가 (versions.py name_ok). */
export function nameOk(n) {
  if (!NAME_SHAPE.test(n)) return false;
  if (startsUpper(n)) return true;
  const tokens = n.split(/[ -]/);
  return tokens.length > 1 && tokens.some(startsUpper);
}

/** KJV 1769 의 합자 표기. */
export function ligatures(name) {
  const out = [];
  for (const [a, b] of [['ae', 'æ'], ['oe', 'œ'], ['Ae', 'Æ'], ['Oe', 'Œ']]) if (name.includes(a)) out.push(name.split(a).join(b));
  return out;
}

/** 본문에서 소문자로 쓰이는 낱말 (보통명사 거르개의 근거). */
export function commonWords(texts) {
  const words = new Set();
  for (const text of texts) for (const t of Object.values(text))
    for (const m of t.matchAll(/[A-Za-zÀ-ɏ][A-Za-zÀ-ɏ’'-]*/g)) if (startsLower(m[0])) words.add(m[0]);
  return words;
}

/** 장소별 영문 이름 목록. { names, namesCi, dropped } — names 는 긴 것부터. */
export function englishNames(place, tix, altEn, common) {
  const names = new Set();
  const base = (place.en || '').replace(DISAMB, '').trim();
  if (base) names.add(base);
  for (const n of Object.keys(place.names)) names.add(n.trim());
  const rec = place.tipnrIds[0] ? tix.byKeyExact.get(place.tipnrIds[0]) : null;
  if (rec) for (const sub of rec.subs) for (const f of sub.rawForms) for (const n of f) names.add(n);
  const keep = new Set(), dropped = [];
  for (const n of names) {
    if (!n || !nameOk(n)) continue;
    if (!n.includes(' ') && !n.includes('-') && common.has(n.toLowerCase())) { dropped.push(n); continue; }
    keep.add(n);
  }
  const alt = altEn[place.id] || {};
  for (const n of alt.names || []) if (n.trim()) keep.add(n.trim());
  const cs = new Set((alt.names_cs || []).map(n => n.trim()).filter(Boolean));
  for (const n of [...keep]) for (const l of ligatures(n)) keep.add(l);
  for (const n of [...cs]) for (const l of ligatures(n)) cs.add(l);
  return { names: [...new Set([...keep, ...cs])].sort(cmpLenDesc), namesCi: [...keep].sort(cmpLenDesc), dropped, primary: base };
}

/** 원자료 TIPNR 표기 칸을 versions.py _tipnr_forms 와 같은 방식으로 편다(쉼표를 나누지 않는다). */
export function tipnrFormsLikeBuild(raw) {
  const out = [];
  for (const piece of (raw || '').split(';')) {
    const p = piece.trim().replace(/\s*=\s*[A-Za-z,;\s]+$/, '').replace(/\//g, '').trim();
    if (!p) continue;
    const m = p.match(/^\((.+?)\s?\)(.+)$/);
    if (m) { out.push(`${m[1]} ${m[2]}`.trim(), m[2].trim()); } else out.push(p);
  }
  return out.map(s => s.trim()).filter(Boolean);
}

const leftOk = (t, s) => {
  if (s === 0) return true;
  const c = t[s - 1];
  if (isAlpha(c)) return false;
  return !(c === '-' && s >= 2 && isAlpha(t[s - 2]));
};
const rightOk = (t, e) => {
  if (e >= t.length) return true;
  const c = t[e];
  if (isAlpha(c)) return false;
  return !(c === '-' && e + 1 < t.length && isAlpha(t[e + 1]));
};

export function findAllEn(text, name, ci = false) {
  const hay = ci ? text.toLowerCase() : text, needle = ci ? name.toLowerCase() : name;
  const spans = [];
  let i = 0;
  for (;;) {
    i = hay.indexOf(needle, i);
    if (i < 0) return spans;
    const e = i + needle.length;
    if (leftOk(text, i) && rightOk(text, e)) { spans.push([i, e]); i = e; } else i += 1;
  }
}

/** 한 절에서 한 장소의 표기는 하나만 쓴다 (versions.py locate). { spans, name } */
export function locateEn(text, { names, namesCi, primary }) {
  const pick = byName => {
    if (!byName.size) return { spans: [], name: null };
    const key = byName.has(primary) ? primary
      : [...byName.keys()].sort((a, b) => b.length - a.length || (a < b ? 1 : a > b ? -1 : 0))[0];
    return { spans: byName.get(key), name: key };
  };
  const byName = new Map();
  for (const n of names) { const got = findAllEn(text, n); if (got.length) byName.set(n, got); }
  if (byName.size) return pick(byName);
  for (const n of namesCi) { const got = findAllEn(text, n, true); if (got.length) byName.set(n, got); }
  return pick(byName);
}

/** 이름의 비교용 꼴: 번호와 문장부호를 떼고 소문자로 */
export const plainName = s => s.replace(/\s+\d+$/, '').toLowerCase().replace(/[^a-z]/g, '');

/** (제안 규칙) 같은 절에 그 이름을 대표 이름으로 갖는 다른 장소가 있으면, 그 별칭을 쓰지 않는다. */
export function withoutOthersNames(idx, ownName, otherNames) {
  const taken = new Set(otherNames.map(plainName)); taken.delete(plainName(ownName));
  const keep = n => !taken.has(plainName(n));
  return { ...idx, names: [...idx.names].filter(keep), namesCi: [...idx.namesCi].filter(keep) };
}

/**
 * 영문 역본 하나의 밑줄을 다시 만든다. placeIds 는 places.json 에 들어가는 장소.
 * opts.ownFirst — 위의 제안 규칙을 켠다. opts.byVerse(osis → [pid])가 필요하다.
 */
export function simulateEn(text, placeIds, ob, nameIndex, opts = {}) {
  const cand = new Map(), status = new Map();
  for (const pid of [...placeIds].sort()) {
    const idx = nameIndex.get(pid);
    for (const v of ob.get(pid).verses) {
      const t = text[v.osis], key = `${pid}|${v.osis}`;
      if (t === undefined) { status.set(key, 'no_verse'); continue; }
      const others = opts.ownFirst ? (opts.byVerse.get(v.osis) || []).filter(q => q !== pid).map(q => ob.get(q).en) : null;
      const { spans } = locateEn(t, others?.length ? withoutOthersNames(idx, ob.get(pid).en, others) : idx);
      if (!spans.length) { status.set(key, 'not_found'); continue; }
      status.set(key, 'located');
      if (!cand.has(v.osis)) cand.set(v.osis, []);
      for (const [s, e] of spans) if (!cand.get(v.osis).some(c => c[0] === s && c[1] === e && c[2] === pid)) cand.get(v.osis).push([s, e, pid]);
    }
  }
  const mentions = new Map();
  for (const [osis, cs] of cand) {
    const kept = resolveOverlaps(cs);
    mentions.set(osis, kept);
    const alive = new Set(kept.map(k => k[2]));
    for (const c of cs) if (!alive.has(c[2])) status.set(`${c[2]}|${osis}`, 'overlap_lost');
  }
  return { mentions, status };
}

/** TIPNR 색인에 "글자 그대로의 열쇠" 색인과 원래 표기 칸을 더한다. */
export function prepareTipnrForEnglish(tipnr, tix) {
  tix.byKeyExact = new Map();
  for (const rec of tipnr) {
    if (rec.kind !== 'PLACE') continue;
    tix.byKeyExact.set(rec.key, rec);
    for (const sub of rec.subs) sub.rawForms = [tipnrFormsLikeBuild(sub.rawName)];
  }
  return tix;
}
export { tipnrForms };
