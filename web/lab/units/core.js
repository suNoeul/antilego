// 단위 각주(?lab=units)의 계산 부분. 화면(DOM)을 쓰지 않으므로 브라우저와 Node 검사가 함께 쓴다.
// 수 표현을 읽는 일은 데이터를 만들 때 끝낸다(spikes/18-units/build/numbers.mjs). 여기서는 범위 계산과 표기만 한다.

const trim0 = s => s.replace(/\.0+$/, '').replace(/(\.\d*[1-9])0+$/, '$1');
const sig = (x, d) => Number(x.toPrecision(d));

// 큰 수는 "44만", "2,200"처럼 적는다.
function num(x) {
  if (x >= 100000 && Number.isInteger(x / 10000)) return `${(x / 10000).toLocaleString('en-US')}만`;
  if (x >= 1000) return Math.round(x).toLocaleString('en-US');
  return trim0(x.toFixed(3));
}
const SCALES = {
  m: [[1000, 'km'], [1, 'm'], [0.01, 'cm'], [0.001, 'mm']],
  g: [[1e6, 't'], [1000, 'kg'], [1, 'g']],
  L: [[1, 'L'], [0.001, 'mL']],
};

// 기준 단위(m, g, L)의 범위 [lo, hi]를 "약 130~160m" 꼴로 적는다.
// 유효 숫자는 둘이다(자료의 정밀도보다 자세히 적지 않는다). 자료들이 거의 같은 값을 대는 단위만 digits 로 셋을 쓴다.
export function fmtRange(lo, hi, base, digits = 2) {
  const scales = SCALES[base];
  if (!scales || !(lo > 0) || !(hi >= lo)) return '';
  const pick = scales.find(sc => lo >= sc[0] * 0.9995) || scales[scales.length - 1];
  const a = sig(lo / pick[0], digits), b = sig(hi / pick[0], digits);
  if (hi / lo < 1.02 || a === b) return `약 ${num(sig((lo + hi) / 2 / pick[0], digits))}${pick[1]}`;
  return `약 ${num(a)}~${num(b)}${pick[1]}`;
}

// 수량을 곱한 범위. qty 가 [a, b]면("두 세 통") 가장 작은 값과 가장 큰 값을 잡는다.
export function rangeOf(unit, qty) {
  if (!unit || !(unit.lo > 0) || !(unit.hi >= unit.lo)) return null;
  const q = qty == null ? [1, 1] : Array.isArray(qty) ? qty : [qty, qty];
  if (!(q[0] > 0) || !(q[1] >= q[0])) return null;
  return [unit.lo * q[0], unit.hi * q[1]];
}

// 수량을 글로 적는다: 1 → "1", 12000 → "12,000", 2.5 → "2.5", 0.1 → "10분의 1", [2, 3] → "2~3"
export function fmtQty(qty) {
  if (qty == null) return '';
  if (Array.isArray(qty)) return `${fmtQty(qty[0])}~${fmtQty(qty[1])}`;
  if (Number.isInteger(qty) || Number.isInteger(qty * 2)) return num(qty);
  for (const den of [3, 4, 5, 6, 8, 10, 20]) {
    const n = qty * den;
    if (Math.abs(n - Math.round(n)) < 1e-9) return `${den}분의 ${Math.round(n)}`;
  }
  return trim0(qty.toFixed(2));
}

// 낮을 해 뜰 때부터 열둘로 나눈 "제 N시"를 오늘 시각으로 옮긴다. night 는 밤 시각("밤 제 삼시").
export function hourToClock(n, night = false) {
  if (!Number.isInteger(n) || n < 1 || n > 12) return '';
  const h = 6 + n;
  if (night) return h < 12 ? `밤 ${h}시쯤` : h === 12 ? '자정쯤' : `새벽 ${h - 12}시쯤`;
  if (h < 12) return `오전 ${h}시쯤`;
  return h === 12 ? '낮 12시쯤' : `오후 ${h - 12}시쯤`;
}
