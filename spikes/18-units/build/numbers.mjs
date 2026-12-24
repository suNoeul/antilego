// 개역한글의 수 표현을 읽고, 단위 낱말 앞뒤에서 수량을 찾는다. 표시 데이터를 만들 때(build)와 검사할 때만 쓴다.
// 화면은 이미 계산된 수량을 받으므로 이 파일을 내려받지 않는다.

// "십 륙", "육백 륙십 륙"처럼 두음법칙을 따르지 않은 꼴도 본문에 있어 륙을 함께 읽는다.
const DIG = { 일: 1, 이: 2, 삼: 3, 사: 4, 오: 5, 육: 6, 륙: 6, 칠: 7, 팔: 8, 구: 9 };
const MUL = { 십: 10, 백: 100, 천: 1000 };
export const SINO_CHARS = '일이삼사오육륙칠팔구십백천만';
const SINO_RE = new RegExp(`^[${SINO_CHARS}]+$`);

// "일백 사십 사" → 144, "일만 이천" → 12000. 자리 순서가 어긋나면 null(모호하면 읽지 않는다).
export function parseSino(src) {
  const s = String(src).replace(/\s+/g, '');
  if (!s || !SINO_RE.test(s)) return null;
  let total = 0, sec = 0, num = 0, lastMul = Infinity, seenMan = false, prevDigit = false;
  for (const ch of s) {
    if (ch in DIG) {
      if (prevDigit) return null;                 // "이 삼"처럼 숫자가 잇따르면 수 하나가 아니다
      num = DIG[ch]; prevDigit = true;
    } else if (ch in MUL) {
      const m = MUL[ch];
      if (m >= lastMul) return null;              // "십 백"처럼 자리가 거꾸로면 읽지 않는다
      sec += (num || 1) * m; num = 0; lastMul = m; prevDigit = false;
    } else {                                      // 만
      if (seenMan) return null;
      total += ((sec + num) || 1) * 10000;
      sec = 0; num = 0; lastMul = Infinity; seenMan = true; prevDigit = false;
    }
  }
  return total + sec + num;
}

const NAT1 = { 한: 1, 두: 2, 세: 3, 서: 3, 석: 3, 네: 4, 너: 4, 넉: 4, 다섯: 5, 닷: 5, 여섯: 6, 엿: 6, 일곱: 7, 여덟: 8, 아홉: 9 };
const NAT10 = { 열: 10, 스물: 20, 서른: 30, 마흔: 40, 쉰: 50, 예순: 60, 일흔: 70, 여든: 80, 아흔: 90 };
const NAT_AFTER = { 하나: 1, 둘: 2, 셋: 3, 넷: 4, 열: 10 };
const NAT_RE = new RegExp(`^(?:(${Object.keys(NAT10).join('|')})(${Object.keys(NAT1).join('|')})?|(${Object.keys(NAT1).join('|')})|(스무))$`);

// "한" → 1, "열 두" → 12, "열다섯" → 15, "스무" → 20
export function parseNative(src) {
  const s = String(src).replace(/\s+/g, '');
  const m = NAT_RE.exec(s);
  if (!m) return null;
  if (m[4]) return 20;
  if (m[3]) return NAT1[m[3]];
  return NAT10[m[1]] + (m[2] ? NAT1[m[2]] : 0);
}

export function parseKoNumber(src) {
  const a = parseSino(src);
  return a != null ? a : parseNative(src);
}

const isNumToken = t => SINO_RE.test(t) || parseNative(t) != null;
const BOUNDARY = /[\s,.;:·()'"“”‘’]/;
// "반" 뒤에 와도 되는 글자(조사·어미). "반석", "반드시" 같은 다른 낱말을 수로 읽지 않으려는 것이다.
const HALF_TAIL = /^(?:$|[\s,.;:)]|이[\s요라며니고]|을|은|과|씩|으로|에|되|쯤|가)/;
const FRAC_RE = new RegExp(`^(의)? ?([${SINO_CHARS}]+)분(?:지|의)? ?([${SINO_CHARS}]+)`);
const AFTER_TAIL = '(?=$|[\\s,.;:)]|[을를이가에은는과와씩])';

// 단위 낱말(text[s..e))의 앞뒤에서 수량을 찾는다.
// 돌려주는 값: { s, e, qty } — 수와 단위를 아우르는 구간과 수량. 수를 못 읽으면 qty 는 null 이고 구간은 단위 낱말 그대로다.
// qty 는 수 하나이거나, "두 세 통"처럼 어림한 수일 때 [가장 작은 수, 가장 큰 수]다.
// opts.after: 단위 뒤에 오는 수("데나리온 하나", "다릭 일만")도 읽는다.
export function readQuantity(text, s, e, opts = {}) {
  let start = s, end = e, qty = null;

  // 앞: "삼백 규빗", "오백척", "열 두 규빗", "반 세겔", "사분 일 갑", "육백 륙십 륙 금 달란트"
  let i = s;
  const gold = /[일이삼사오육륙칠팔구십백천만] 금 $/.test(text.slice(Math.max(0, s - 4), s));
  if (gold) i = s - 2;
  const attached = i > 0 && !BOUNDARY.test(text[i - 1]);
  if (!attached && text[i - 1] === ' ') i--;
  const tokens = [];                                // 뒤에서 앞으로 모은다: [{ t, s }]
  for (let guard = 0; guard < 8; guard++) {
    let j = i;
    while (j > 0 && !BOUNDARY.test(text[j - 1])) j--;
    const tok = text.slice(j, i);
    if (!tok) break;
    // 수 낱말, "반", 분수의 앞쪽("십분지")만 잇는다. 붙여 쓴 꼴("오백척", "서말")도 수 낱말이 통째로 붙은 것만 읽는다.
    if (!isNumToken(tok) && tok !== '반' && !/^[일이삼사오육륙칠팔구십백]+분(?:지|의)?$/.test(tok)) break;
    tokens.push({ t: tok, s: j });
    if (j === 0 || text[j - 1] !== ' ') break;
    i = j - 1;
  }
  // 가장 긴 것부터, 수로 읽히는 꼬리를 고른다.
  for (let n = tokens.length; n >= 1 && qty == null; n--) {
    const part = tokens.slice(0, n).reverse();
    const words = part.map(x => x.t);
    const joined = words.join(' ');
    let v = null;
    if (joined === '반') v = 0.5;
    else if (/분/.test(joined)) {
      const m = /^([일이삼사오육륙칠팔구십백 ]+)분(?:지|의)? ?([일이삼사오육륙칠팔구십 ]+)$/.exec(joined);
      const den = m && parseSino(m[1]), numr = m && parseSino(m[2]);
      if (den && numr && numr < den) v = numr / den;
    } else if (!words.includes('반')) {
      v = parseKoNumber(joined);
      if (v == null && words.length === 2) {        // "두 세 통" → 2~3
        const a = parseNative(words[0]), b = parseNative(words[1]);
        if (a && b === a + 1 && b < 10) v = [a, b];
      }
    }
    if (Array.isArray(v) || v > 0) { qty = v; start = part[0].s; }
  }

  // 뒤: "규빗 반", "에바 십분 일", "힌의 사분 일", "데나리온 둘"
  const rest = text.slice(e);
  const half = /^ ?반/.exec(rest);
  const frac = FRAC_RE.exec(rest);
  if (frac && (qty == null || qty === 1)) {
    // "십분지 삼이요"의 "이"는 수가 아니라 어미다. 수로 읽히는 가장 긴 앞부분을 고른다
    const den = parseSino(frac[2]);
    let top = frac[3];
    while (top && !(parseSino(top) && parseSino(top) < den)) top = top.slice(0, -1);
    if (den && top) { qty = parseSino(top) / den; end = e + frac[0].length - (frac[3].length - top.length); }
  } else if (half && Number.isInteger(qty) && HALF_TAIL.test(rest.slice(half[0].length))) {
    qty += 0.5; end = e + half[0].length;           // 앞에 수가 없는 "규빗 반"은 읽지 않는다
  } else if (qty == null && opts.after) {
    const m = new RegExp(`^ (${Object.keys(NAT_AFTER).join('|')})${AFTER_TAIL}`).exec(rest);
    const sm = new RegExp(`^ ([${SINO_CHARS}]+(?: [${SINO_CHARS}]+)*)${AFTER_TAIL}`).exec(rest);
    if (m) { qty = NAT_AFTER[m[1]]; end = e + m[0].length; }
    else if (sm && parseSino(sm[1]) != null) { qty = parseSino(sm[1]); end = e + sm[0].length; }
  }
  return { s: start, e: end, qty };
}
