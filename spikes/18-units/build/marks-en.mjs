// 영어 본문의 단위 표시. 개역한글 표시(이미 대조가 끝난 것)와 단위·수량이 같거나, KJV와 BSB가 서로 같을 때만 싣는다.
//   node spikes/18-units/build/marks-en.mjs      맞은 수와 맞지 않아 뺀 것을 보여 준다
import { loadAll, findCandidates } from './survey.mjs';
import { loadVersion } from './bible.mjs';
import { toMarks } from './marks.mjs';
import { readQuantityEn, ORDINAL } from './numbers-en.mjs';
import { FORMS_EN } from '../dict/forms-en.mjs';
import { NOT_MARKED } from '../dict/excluded.mjs';
import { UNITS } from '../dict/units.mjs';
import { rangeOf } from '../../../web/lab/units/core.js';

// 크기가 같은지 본다. 수가 없으면 하나로 셈한다("an omer"와 "오멜로"). 한 베가와 반 세겔도 같다.
const amount = (unit, q) => rangeOf(UNITS[unit], q) || [].concat(q ?? 1, q ?? 1).slice(0, 2);
const same = (u1, q1, u2, q2) => UNITS[u1].kind === UNITS[u2].kind && amount(u1, q1).every((x, i) => Math.abs(x / amount(u2, q2)[i] - 1) < 1e-3);
// 개역한글에 표시가 없는 까닭이 "크기를 알 수 없다"인 절은 영어에서도 표시하지 않는다
const UNKNOWN = ref => /알 수 없|정할 수 없|칠십인역과 BSB에서는/.test(NOT_MARKED[ref] || '');

export function findEnglish(all, ver) {
  const out = [];
  for (const [ref, verse] of all[ver]) {
    if (UNKNOWN(ref) || /^Ezek\.(45\.[13-6]|48\.\d+|42\.20)$/.test(ref)) continue;          // 장대인지 규빗인지 모호한 곳(dict/excluded.mjs)
    const kj = all.kjv.get(ref);
    for (const f of FORMS_EN) {
      if ((f.ver && f.ver !== ver) || (f.only && !f.only.includes(ref)) || (f.books && !f.books.includes(ref.split('.')[0]))) continue;
      const tagged = f.strong ? (kj?.words || []).filter(w => f.strong.includes(w.strong)) : null;
      if (tagged && !tagged.length && f.exact) continue;                                   // 뜻이 하나뿐인 낱말은 번호가 없어도 대조로 거른다(KJV가 보충한 낱말)
      let n = 0;
      for (const m of verse.text.matchAll(f.re)) {
        const at = m.index, to = at + m[0].length;
        if (f.exact && ver === 'kjv' && !tagged.some(w => w.s < to && at < w.e)) continue;
        if (f.first && n) continue;
        n++;
        const q = f.whole ? { s: at, e: to, qty: f.ordinal ? ORDINAL[m[0].split(' ')[0].toLowerCase()] : f.qty ?? null } : readQuantityEn(verse.text, at, to);
        if (f.need && q.qty == null) continue;
        out.push({ ref, f, ...q, t: verse.text.slice(q.s, q.e), tag: !tagged || tagged.length > 0 });
      }
    }
  }
  return out;
}

// { kjv: { marks, left }, bsb: { marks, left } } — left 는 대조할 짝이 없어 싣지 않은 것이다
export function englishMarks(all, krvMarks) {
  const ko = new Map(), found = { kjv: findEnglish(all, 'kjv'), bsb: findEnglish(all, 'bsb') }, out = {};
  for (const m of krvMarks) (ko.get(m.ref) || ko.set(m.ref, []).get(m.ref)).push(m);
  for (const ver of ['kjv', 'bsb']) {
    const other = found[ver === 'kjv' ? 'bsb' : 'kjv'], mentions = loadVersion(ver), marks = [], left = [];
    for (const c of found[ver]) {
      const near = ko.get(c.ref) || [], kin = near.filter(m => c.f.units.includes(m.unit));
      const as = m => (c.f.units.includes(m.unit) ? m.unit : c.f.units[0]), twin = near.find(m => same(as(m), c.qty, m.unit, m.qty));
      const both = c.tag && other.some(o => o.ref === c.ref && same(c.f.units[0], c.qty, o.f.units[0], o.qty));
      const ok = twin || both || (c.qty == null && kin.length);                             // 수가 없으면 단위의 풀이만 하므로 단위만 맞으면 된다
      const unit = (twin ? as(twin) : kin[0]?.unit) || (c.ref.startsWith('Ezek.') && c.f.ezek) || c.f.units[0];
      const mark = { ref: c.ref, s: c.s, e: c.e, t: c.t, unit, qty: c.qty, note: c.f.note || twin?.note || null, by: twin ? 'krv' : both ? 'en' : 'unit' };
      (ok ? marks : left).push(mark);
    }
    const order = new Map([...all[ver].keys()].map((r, i) => [r, i])), kept = [];
    marks.sort((a, b) => order.get(a.ref) - order.get(b.ref) || a.s - b.s);
    for (const m of marks) {
      const prev = kept.at(-1);
      if (prev?.ref === m.ref && m.s < prev.e || mentions.get(m.ref).mentions.some(x => m.s < x.e && x.s < m.e)) { left.push({ ...m, clash: true }); continue; }
      kept.push(m);
    }
    out[ver] = { marks: kept, left };
  }
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const all = loadAll(), en = englishMarks(all, toMarks(findCandidates(all), all.krv).marks);
  for (const [ver, { marks, left }] of Object.entries(en)) {
    const by = k => marks.filter(m => m.by === k).length;
    console.log(`${ver}: 표시 ${marks.length}개(개역한글과 같음 ${by('krv')}, 두 영어 역본이 같음 ${by('en')}, 수 없이 단위만 같음 ${by('unit')}), 뺀 것 ${left.length}`);
    for (const m of left) console.log(`   뺌 ${m.ref} "${m.t}" ${m.unit} ${m.qty}${m.clash ? ' 겹침' : ''}`);
    if (process.argv.includes('-v')) for (const m of marks) if (m.by !== 'krv') console.log(`   ${m.by} ${m.ref} "${m.t}" ${m.unit} ${m.qty}`);
  }
}
