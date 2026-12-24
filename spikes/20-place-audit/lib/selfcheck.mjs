// 점검 스크립트가 "대표 한글 표기가 다른 지명이나 일반 낱말로 잘못 들어간 경우"를 스스로 찾아내는지 잰다.
// 표기가 맞다고 확인된 장소에 일부러 틀린 표기를 심고, 판정 함수가 잡아내는 비율을 센다. 난수는 고정된 씨앗을 쓴다.
import { judgeKo, borrowedKo } from './detect.mjs';
import { spanCandidates } from './search.mjs';

export function plantedErrors(ctx, entries) {
  const touched = new Set(entries.filter(e => e.act !== 'ok' && e.act !== 'alt').map(e => e.pid));
  const good = [...ctx.info.values()].filter(i => i.displayed && !touched.has(i.id));
  let seed = 20261224;
  const rnd = n => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed % n; };
  const kinds = { '같은 절의 다른 지명': [0, 0], '같은 절의 일반 낱말': [0, 0], '조사 포함': [0, 0] }, missed = [];
  const test = (kind, info, ko) => {
    const fake = { ...info, ko }, v = judgeKo(fake).verdict;
    const hit = kind === '조사 포함' ? v === 'josa' || v === 'wrong' : ['wrong', 'josa', 'weak'].includes(v) || Boolean(borrowedKo(ctx, fake));
    kinds[kind][1]++; if (hit) kinds[kind][0]++; else missed.push([kind, info.en, info.ko, ko]);
  };
  for (const i of good) {
    const verses = i.place.verses.map(v => v.osis).filter(o => (ctx.sim.mentions.get(o) || []).some(m => m[2] === i.id));
    if (!verses.length) continue;
    const osis = verses[rnd(verses.length)], text = ctx.web.text.krv[osis], here = ctx.sim.mentions.get(osis);
    const others = [...new Set(here.filter(m => m[2] !== i.id && !touched.has(m[2])).map(m => text.slice(m[0], m[1])))].filter(x => x !== i.ko && !x.includes(i.ko) && !i.ko.includes(x));
    if (others.length) test('같은 절의 다른 지명', i, others[rnd(others.length)]);
    const words = spanCandidates(text, 1).filter(c => c.text.length >= 2 && here.every(m => c.e <= m[0] || c.s >= m[1])).map(c => c.text);
    if (words.length) test('같은 절의 일반 낱말', i, words[rnd(words.length)]);
    const own = here.find(m => m[2] === i.id), josa = (text.slice(own[1]).match(/^(에서|에게|에|과|와|은|는|을|를|의|으로|로)(?![가-힣])/) || [])[1];
    if (josa) test('조사 포함', i, text.slice(own[0], own[1]) + josa);
  }
  return { kinds: Object.fromEntries(Object.entries(kinds).map(([k, [a, b]]) => [k, { found: a, planted: b }])), missed };
}
