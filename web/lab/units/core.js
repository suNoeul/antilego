// 단위 각주(?lab=units)의 계산 부분. 화면(DOM)을 쓰지 않으므로 브라우저와 Node 검사가 함께 쓴다.
// 수 표현을 읽는 일은 데이터를 만들 때 끝낸다(spikes/18-units/build/numbers.mjs). 여기서는 범위를 셈하고 풀이 문장을 만든다.

const trim0 = s => s.replace(/\.0+$/, '').replace(/(\.\d*[1-9])0+$/, '$1');
const sig = (x, d) => Number((x * (1 + 1e-9)).toPrecision(d));   // 4.35가 4.3이 되지 않게 반올림한다

// 큰 수는 "4만 4천", "44만", "2,200"처럼 적는다.
export function fmtNum(x) {
  if (x >= 10000 && Number.isInteger(x / 1000)) {
    const man = Math.floor(x / 10000), rest = (x % 10000) / 1000;
    return `${man.toLocaleString('en-US')}만${rest ? ` ${rest}천` : ''}`;
  }
  if (x >= 1000) return Math.round(x).toLocaleString('en-US');
  return trim0(x.toFixed(3));
}
// [이 값부터, 기준 단위의 몇 배, 이름] 작은 단위는 소수로 적어도 읽기 쉬운 데까지 큰 단위를 쓴다.
const SCALES = {
  m: [[1000, 1000, 'km'], [1, 1, 'm'], [0.01, 0.01, 'cm'], [0, 0.001, 'mm']],
  m2: [[0, 1, '㎡']],
  g: [[1e6, 1e6, 't'], [1000, 1000, 'kg'], [0, 1, 'g']],
  L: [[0.9, 1, 'L'], [0, 0.001, 'mL']],
};
export const BASE = { length: 'm', area: 'm2', weight: 'g', volume: 'L' };

// 기준 단위(m, m2, g, L)의 범위 [lo, hi]를 "약 130~160m" 꼴로 적는다.
// 유효 숫자는 둘이다(자료의 정밀도보다 자세히 적지 않는다). 자료들이 거의 같은 값을 대는 단위만 digits 로 셋을 쓴다.
export function fmtRange(lo, hi, base, digits = 2) {
  const scales = SCALES[base];
  if (!scales || !(lo > 0) || !(hi >= lo)) return '';
  const [, div, name] = scales.find(sc => lo >= sc[0] * 0.9995);
  const a = sig(lo / div, digits), b = sig(hi / div, digits);
  if (hi / lo < 1.015 || a === b) return `약 ${fmtNum(sig((lo + hi) / 2 / div, digits))}${name}`;
  return `약 ${fmtNum(a)}~${fmtNum(b)}${name}`;
}

// 수량을 곱한 범위. qty 가 [a, b]면("두 세 통") 가장 작은 값과 가장 큰 값을 잡는다.
export function rangeOf(unit, qty) {
  if (!unit || !(unit.lo > 0) || !(unit.hi >= unit.lo)) return null;
  const q = qty == null ? [1, 1] : Array.isArray(qty) ? qty : [qty, qty];
  if (!(q[0] > 0) || !(q[1] >= q[0])) return null;
  return [unit.lo * q[0], unit.hi * q[1]];
}

// 수량을 글로 적는다: 1 → "한", 60 → "60", 12000 → "1만 2천", 2.5 → "2.5", 0.1 → "10분의 1", [2, 3] → "2~3"
export function fmtQty(qty) {
  if (qty == null) return '';
  if (Array.isArray(qty)) return qty.map(q => fmtNum(q)).join('~');
  if (qty === 1) return '한';
  if (qty === 2) return '두';
  return Number.isInteger(qty) || Number.isInteger(qty * 2) ? fmtNum(qty) : fmtFrac(qty);
}
export function fmtFrac(x) {
  for (const den of [2, 3, 4, 5, 6, 8, 10, 16, 20, 32, 40, 64, 80, 128]) {
    const n = x * den;
    if (Math.abs(n - Math.round(n)) < 1e-4) return `${den}분의 ${Math.round(n)}`;
  }
  return trim0(x.toFixed(2));
}

// 낮을 해 뜰 때부터 열둘로 나눈 "제 N시"를 오늘 시각으로 옮긴다. night 는 밤 시각("밤 제 삼시").
export function hourToClock(n, night = false) {
  if (!Number.isInteger(n) || n < 1 || n > 12) return '';
  const h = 6 + n;
  if (night) return h < 12 ? `밤 ${h}시쯤` : h === 12 ? '자정쯤' : `새벽 ${h - 12}시쯤`;
  if (h < 12) return `오전 ${h}시쯤`;
  return h === 12 ? '낮 12시쯤' : `오후 ${h - 12}시쯤`;
}

const DAYS = { 1: '하루', 2: '이틀', 3: '사흘', 4: '나흘', 10: '열흘' };
const count = (n, word) => { const t = fmtNum(n); return /\d$/.test(t) ? t + word : `${t} ${word}`; };   // "100일", "20만 년"

// 돈은 품꾼의 하루 품삯(=1)을 단위로 셈한다. 오늘날의 돈으로 바꾸지 않는다.
export function fmtWage(unit, qty) {
  const r = rangeOf(unit, qty);
  if (!r) return '';
  const [lo, hi] = r, tail = unit.about ? '쯤' : '';
  if (hi < 1) return `품꾼 하루 품삯의 ${fmtFrac(lo)}에서 ${fmtFrac(hi)}`;
  if (unit.years) return `품꾼의 ${count(lo, '년')} 품삯${tail}`;
  return `품꾼의 ${DAYS[lo] || count(lo, '일')} 품삯${tail}`;
}

// 받침이 있으면 앞의 조사를, 없으면 뒤의 조사를 붙인다: josa('규빗', '은', '는') → "규빗은"
export function josa(word, a, b) {
  const code = word.charCodeAt(word.length - 1) - 0xAC00;
  return word + (code >= 0 && code < 11172 && code % 28 ? a : b);
}

// 표시 하나의 풀이. mark: { t, unit, qty, note }, dict: dict.json
// 돌려주는 값: { head: 본문의 말, name: 영어 본문일 때 단위의 우리말 이름, value: 셈한 값, text: 풀이 문장, varies: 자료마다 값이 다른지, src: 근거 이름들 }
export function describe(mark, dict) {
  const u = dict.units[mark.unit];
  if (!u) return null;
  const base = BASE[u.kind], range = rangeOf(u, mark.qty), text = [], many = mark.qty != null && mark.qty !== 1;
  let value = u.value || '';
  if (base && range) value = fmtRange(range[0], range[1], base, many ? 2 : u.digits);
  else if (u.kind === 'wage') value = fmtWage(u, mark.qty);
  else if (u.kind === 'hour') value = hourToClock(mark.qty, u.night);
  else if (u.kind === 'span') value = mark.qty === 0.5 ? '약 30분' : `약 ${fmtNum(mark.qty)}시간`;
  const en = /[A-Za-z]/.test(mark.t), said = u.says?.find(w => mark.t.includes(w));
  if (u.orig?.some(w => mark.t.includes(w))) text.push(`원문은 ${fmtQty(mark.qty)} ${u.name}입니다.`);
  else if (said) text.push(`${josa(said, '은', '는')} ${josa(u.name, '을', '를')} 옮긴 말입니다.`);
  text.push(u.text);
  if (!en && u.ko) text.push(u.ko);                          // 우리말로 옮긴 표현에만 맞는 말(우리 전통의 삼경과 다르다 …)
  // 한 단위의 크기는 셈한 값과 다를 때만 적는다
  if (many && !u.bare && range) text.push(`${u.one || `한 ${josa(u.name, '은', '는')}`} ${base ? fmtRange(u.lo, u.hi, base, u.digits) : fmtWage(u, 1)}입니다.`);
  if (mark.note && dict.notes[mark.note]) text.push(dict.notes[mark.note]);
  return { head: mark.t, name: en && (base || u.kind === 'wage') ? u.name : '', value, text: text.join(' '), varies: !!base && u.hi / u.lo >= 1.015, src: (u.src || []).map(k => dict.sources[k]).filter(Boolean) };
}
