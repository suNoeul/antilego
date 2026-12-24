// RESULT.md에 넣는 단위별 횟수표를 데이터에서 뽑는다. 원본(data/raw/)이 있어야 한다.
//   node spikes/18-units/audit/table.mjs
import { loadAll, findCandidates } from '../build/survey.mjs';
import { toMarks } from '../build/marks.mjs';
import { englishMarks } from '../build/marks-en.mjs';
import { loadIndex, koRef } from '../build/bible.mjs';
import { UNITS } from '../dict/units.mjs';
import { BASE, fmtRange, fmtWage } from '../../../web/lab/units/core.js';

const all = loadAll(), cands = findCandidates(all), { marks } = toMarks(cands, all.krv), en = englishMarks(all, marks), index = loadIndex();
const rows = new Map(), count = (list, unit) => list.filter(m => m.unit === unit).length;
for (const m of marks) { const k = `${m.form}|${m.unit}`; (rows.get(k) || rows.set(k, []).get(k)).push(m); }
const size = u => (BASE[u.kind] ? fmtRange(u.lo, u.hi, BASE[u.kind], u.digits) : u.kind === 'wage' ? fmtWage(u, 1) : u.value || (u.kind === 'span' ? '약 1시간' : u.kind === 'hour' ? '시각으로 옮김' : '정해진 길이 없음'));
console.log('| 개역한글의 말 | 원어 단위 | 횟수(절) | 한 단위의 크기 | 대표 절 |\n|---|---|---|---|---|');
const order = Object.keys(UNITS), at = k => order.indexOf(k.split('|')[1]);                 // 사전의 차례(길이, 넓이, 무게, 들이, 돈, 시간)
for (const [k, list] of [...rows].sort((a, b) => at(a[0]) - at(b[0]))) {
  const [form, unit] = k.split('|'), u = UNITS[unit];
  console.log(`| ${form} | ${u.name} | ${list.length}(${new Set(list.map(m => m.ref)).size}) | ${size(u)} | ${koRef(index, list[0].ref)} "${list[0].t}" |`);
}
const no = new Map(); for (const c of cands) if (!c.ok) (no.get(c.form.id) || no.set(c.form.id, new Set()).get(c.form.id)).add(koRef(index, c.ref));
console.log('\n글자는 같지만 단위가 아니어서 거른 것'); for (const [id, refs] of no) console.log(`- ${id}: ${[...refs].join(', ')}`);
console.log(`\n합계: 개역한글 ${marks.length}(${new Set(marks.map(m => m.ref)).size}절), KJV ${en.kjv.marks.length}(${new Set(en.kjv.marks.map(m => m.ref)).size}절), BSB ${en.bsb.marks.length}(${new Set(en.bsb.marks.map(m => m.ref)).size}절)`);
