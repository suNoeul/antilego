// 수량 대조: 개역한글에서 읽은 수량이 같은 절의 KJV·BSB에 나오는 수인지 확인한다. 없으면 이유가 적혀 있어야 한다.
//   node spikes/18-units/audit/quantities.mjs [-v]
import { loadAll, findCandidates } from '../build/survey.mjs';
import { toMarks } from '../build/marks.mjs';
import { numberSet } from '../build/numbers-en.mjs';
import { QTY_REVIEWED } from '../dict/excluded.mjs';

const near = (set, q) => [...set].some(x => Math.abs(x - q) < 1e-6);

export function checkQuantities(all, marks) {
  const out = { same: 0, none: 0, differ: [] };
  for (const m of marks) {
    if (m.qty == null) { out.none++; continue; }
    const kj = numberSet(all.kjv.get(m.ref)?.text || ''), bs = numberSet(all.bsb.get(m.ref)?.text || '');
    const qs = Array.isArray(m.qty) ? m.qty : [m.qty];
    if (qs.every(q => near(kj, q) || near(bs, q))) out.same++;
    else out.differ.push({ ...m, kjv: [...kj], bsb: [...bs], reason: QTY_REVIEWED[`${m.ref}|${m.t}`] || '' });
  }
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const all = loadAll();
  const { marks } = toMarks(findCandidates(all), all.krv);
  const r = checkQuantities(all, marks);
  console.log(`수량이 있는 표시 ${r.same + r.differ.length}개 가운데 영어 본문의 수와 같은 것 ${r.same}, 다른 것 ${r.differ.length}. 수가 없는 표시 ${r.none}`);
  let open = 0;
  for (const m of r.differ) {
    if (!m.reason) open++;
    if (!m.reason || process.argv.includes('-v')) {
      const t = all.krv.get(m.ref).text;
      console.log(`   ${m.ref} [${m.t}] = ${JSON.stringify(m.qty)}  KJV ${m.kjv.join(',')}  BSB ${m.bsb.join(',')}  ${m.reason || '확인 필요'}\n      ${t.slice(Math.max(0, m.s - 30), m.e + 20)}`);
    }
  }
  console.log(open ? `확인이 필요한 곳 ${open}` : '다른 곳마다 이유가 있다');
  process.exit(open ? 1 : 0);
}
