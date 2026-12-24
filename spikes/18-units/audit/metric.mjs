// 범위 대조: 셈한 범위 안에 BSB 각주가 대는 미터법 값이 들어 있는지 확인한다.
// BSB 각주는 절마다 "300 cubits … approximately 450 feet long … (137.2 meters …)"처럼 셈한 값을 적어 두므로 셈과 수량을 함께 검산할 수 있다.
//   node spikes/18-units/audit/metric.mjs [-v]
import { loadAll, findCandidates } from '../build/survey.mjs';
import { toMarks } from '../build/marks.mjs';
import { UNITS } from '../dict/units.mjs';
import { METRIC_REVIEWED } from '../dict/excluded.mjs';
import { BASE, rangeOf } from '../../../web/lab/units/core.js';

const METRIC = [[/millimeters?/, 'm', 0.001], [/centimeters?/, 'm', 0.01], [/kilometers?/, 'm', 1000], [/meters?/, 'm', 1],
  [/metric tons?/, 'g', 1e6], [/kilograms?/, 'g', 1000], [/grams?/, 'g', 1], [/liters?/, 'L', 1]];
// 각주에서 미터법 값을 모두 읽는다. "(137.2 meters long, 22.9 meters wide, and 13.7 meters high)" → 세 값
// 각주도 반올림한 값이므로 마지막 자리의 절반을 앞뒤로 준다: 1.1 meters → 1.05~1.15
export function metricValues(note) {
  const out = [];
  for (const m of note.matchAll(/(\d[\d,]*(?:\.\d+)?)(?: (?:to|and|or) (\d[\d,]*(?:\.\d+)?))?( million)? (millimeters?|centimeters?|kilometers?|metric tons?|kilograms?|grams?|liters?|meters?)(?! square)/g)) {
    const [, base, k] = METRIC.find(([re]) => re.test(m[4]));
    const scale = k * (m[3] ? 1e6 : 1);
    for (const t of [m[1], m[2]]) if (t) {
      const x = Number(t.replace(/,/g, '')), dec = (t.split('.')[1] || '').length;
      const zeros = dec ? 0 : (/0*$/.exec(t.replace(/,/g, ''))[0].length);
      const half = 0.5 * 10 ** (dec ? -dec : Math.max(0, zeros - 1));
      out.push({ base, t: m[0], x: x * scale, lo: (x - half) * scale, hi: (x + half) * scale });
    }
  }
  return out;
}

// 절마다 각주의 값과 표시를 하나씩 짝짓는다. 짝이 없는 각주 값은 수량이나 단위를 잘못 읽었다는 뜻일 수 있어 직접 확인한다.
export function checkMetric(all, marks) {
  const byRef = new Map();
  for (const m of marks) (byRef.get(m.ref) || byRef.set(m.ref, []).get(m.ref)).push(m);
  const out = { values: 0, paired: 0, open: [] };
  for (const [ref, list] of byRef) {
    const free = list.map(m => ({ m, base: BASE[UNITS[m.unit].kind], r: rangeOf(UNITS[m.unit], m.qty) })).filter(x => x.base && x.base !== 'm2');
    for (const v of (all.bsb.get(ref)?.notes || []).flatMap(n => metricValues(n.text))) {
      if (!free.some(f => f.base === v.base) && !list.some(m => BASE[UNITS[m.unit].kind] === v.base)) continue;
      out.values++;
      const i = free.findIndex(f => f.base === v.base && v.hi >= f.r[0] * 0.995 && v.lo <= f.r[1] * 1.005);
      if (i >= 0) { free.splice(i, 1); out.paired++; } else out.open.push({ ref, value: v.t, marks: list, reason: METRIC_REVIEWED[ref] || '' });
    }
  }
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const all = loadAll(), { marks } = toMarks(findCandidates(all), all.krv);
  const r = checkMetric(all, marks);
  const todo = r.open.filter(x => !x.reason);
  console.log(`표시가 있는 절의 BSB 각주 값 ${r.values}개: 셈한 범위와 맞는 것 ${r.paired}, 짝이 없는 것 ${r.open.length}(이유 없는 것 ${todo.length})`);
  for (const x of r.open) if (!x.reason || process.argv.includes('-v'))
    console.log(`   ${x.ref} 각주 "${x.value}" | ${x.marks.map(m => `${m.t}=${m.unit}:${JSON.stringify(m.qty)}`).join(', ')} | ${x.reason || '확인 필요'}`);
  process.exit(todo.length ? 1 : 0);
}
