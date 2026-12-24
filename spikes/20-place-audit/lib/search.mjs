// 절 본문에서 "이 장소의 이름일 법한 토막"을 찾는다.
//
// 빌드가 실제로 그을 수 있는 토막만 후보로 삼는다: 어절의 머리에서 시작하고, 남은 꼬리가
// 낱말 경계 규칙(rules.mjs tailOk)을 통과해야 한다. 띄어 쓴 이름(`기럇 여아림`, `엣 가신`)을 위해
// 이웃한 어절을 최대 세 개까지 잇는다.
import { hangulWords } from './hangul.mjs';
import { tailOk } from './rules.mjs';
import { koUnits, unitSim, GLOSS } from './translit.mjs';

/** 본문의 후보 토막 [{ s, e, text, words }] */
export function spanCandidates(text, maxWords = 2) {
  const words = hangulWords(text);
  const out = [];
  for (let i = 0; i < words.length; i++) {
    let head = '';            // 앞 어절들(통째로 이름의 일부여야 한다)
    for (let n = 0; n < maxWords && i + n < words.length; n++) {
      const w = words[i + n];
      if (n > 0) {
        const gap = text.slice(words[i + n - 1].e, w.s);
        if (gap !== ' ') break;                       // 쉼표·따옴표를 건너 이름이 이어지지 않는다
        head += ' ';
      }
      for (let k = 1; k <= w.word.length; k++) {
        if (!tailOk(w.word.slice(k))) continue;
        out.push({ s: words[i].s, e: w.s + k, text: head + w.word.slice(0, k), words: n + 1 });
      }
      head += w.word;
    }
  }
  return out;
}

/** 장소의 영문 이름에 든 뜻 낱말(Mount·Valley …)에 대응하는 한글 꼬리들. */
export function expectedGenerics(forms) {
  const set = new Set();
  for (const f of forms) for (const g of f.generics || []) for (const k of GLOSS[g] || []) set.add(k);
  return [...set].sort((a, b) => b.length - a.length);
}

/**
 * 토막 하나의 닮음. 장소 이름에 뜻 낱말이 있으면 그 한글 꼬리(`산`·`골짜기`)를 뗀 형태도 본다.
 * { sim, raw, ref, generic }
 */
export function scoreSpan(str, forms, generics) {
  const variants = [[str, null]];
  for (const g of generics) {
    if (str.endsWith(g) && str.length > g.length) {
      let core = str.slice(0, -g.length).trim();
      if (core.endsWith('의') && core.length > 2 && str.includes(' ')) core = core.slice(0, -1).trim();
      if (core) variants.push([core, g]);
    }
  }
  let best = { sim: 0, raw: 0, ref: null, generic: null, piece: false };
  for (const [v, g] of variants) {
    const ku = koUnits(v), kr = koUnits(v, true);
    if (!ku.length) continue;
    for (const f of forms) {
      if (f.part) continue;
      let s = unitSim(f.units, ku);
      if (f.src === 'orig') s *= 0.97;
      const r = f.raw ? unitSim(f.raw, kr) : s;
      if (s > best.sim + 1e-9 || (Math.abs(s - best.sim) <= 1e-9 && r > best.raw)) best = { sim: s, raw: r, ref: f.text, src: f.src, generic: g, core: v };
    }
  }
  return best;
}

/**
 * 절 하나에서 가장 그럴듯한 토막. 닮음이 같으면 조사 없는 쪽(raw), 그다음 긴 쪽.
 * minSim 아래면 null.
 */
export function bestSpan(text, forms, { minSim = 0.6, maxWords = 2, generics = null } = {}) {
  const gens = generics || expectedGenerics(forms);
  let best = null;
  for (const c of spanCandidates(text, maxWords)) {
    const sc = scoreSpan(c.text, forms, gens);
    if (sc.sim < minSim) continue;
    const cand = { ...c, ...sc };
    if (!best || better(cand, best)) best = cand;
  }
  return best;
}

function better(a, b) {
  if (Math.abs(a.sim - b.sim) > 0.004) return a.sim > b.sim;
  if (Math.abs(a.raw - b.raw) > 0.004) return a.raw > b.raw;
  if (a.text.length !== b.text.length) return a.text.length > b.text.length;
  return a.s < b.s;
}
