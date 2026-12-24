// 영어 본문(KJV · BSB)의 수 표현을 읽는다. 개역한글에서 읽은 수량을 대조하고, 영어 본문의 단위에 수량을 붙일 때 쓴다.

const ONES = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12,
  thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19,
  twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90, threescore: 60, fourscore: 80, sixscore: 120 };
const FRAC = { half: 2, third: 3, thirds: 3, quarter: 4, fourth: 4, fifth: 5, sixth: 6, tenth: 10, tenths: 10 };
export const ORDINAL = { first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7, eighth: 8, ninth: 9, tenth: 10, eleventh: 11, twelfth: 12 };
const isNum = w => w in ONES || w === 'hundred' || w === 'thousand' || /^\d[\d,]*$/.test(w);

// 낱말을 위치와 함께 자른다. "twenty-five", "two-tenths"의 붙임표도 낱말 경계로 본다.
function tokens(text) {
  return [...text.matchAll(/\d[\d,]*\d|\d|[A-Za-z]+(?:[’'][a-z]+)?/g)].map(m => ({ w: m[0].toLowerCase(), s: m.index, e: m.index + m[0].length }));
}

// 수 낱말의 값. "five and twenty" → 25, "an hundred and forty and four thousand" → 144000, "a thousand thousand" → 1000000
export function parseEnglish(words) {
  let total = 0, cur = 0, prev = '';
  for (const w of words) {
    if (w === 'and' || w === 'a' || w === 'an') continue;
    if (/^\d/.test(w)) cur += Number(w.replace(/,/g, ''));
    else if (w in ONES) cur += ONES[w];
    else if (w === 'hundred') cur = (cur || 1) * 100;
    else if (w === 'thousand') { if (!cur && prev === 'thousand') total *= 1000; else { total += (cur || 1) * 1000; cur = 0; } }
    else return null;
    prev = w;
  }
  return total + cur || null;
}

// 글 안의 수 표현을 모두 찾는다. [{ s, e, value }] 분수("tenth part", "two-tenths", "half a")와 시각("the third hour")도 값으로 적는다.
export function findNumbersEn(text) {
  const t = tokens(text), out = [];
  // 두 낱말 사이에 쉼표나 마침표가 있으면 다른 수로 본다("two cubits, and three")
  const joined = (i, j) => /^[\s-]*$/.test(text.slice(t[i].e, t[j].s));
  for (let i = 0; i < t.length;) {
    let j = i;
    const lead = (t[i].w === 'a' || t[i].w === 'an') && t[i + 1] && (t[i + 1].w === 'hundred' || t[i + 1].w === 'thousand') && joined(i, i + 1);
    if (lead) j = i + 1;
    if (isNum(t[j].w)) {
      let k = j;
      for (;;) {
        if (t[k + 1] && isNum(t[k + 1].w) && joined(k, k + 1)) k++;
        else if (t[k + 2] && t[k + 1].w === 'and' && isNum(t[k + 2].w) && joined(k, k + 1) && joined(k + 1, k + 2)) k += 2;
        else break;
      }
      let value = parseEnglish(t.slice(i, k + 1).map(x => x.w)), e = t[k].e, next = k + 1;
      if (t[next] && t[next].w in FRAC && t[next].w !== 'half' && joined(k, next) && value < FRAC[t[next].w]) { value /= FRAC[t[next].w]; e = t[next].e; next++; } // two-tenths, one tenth
      out.push({ s: t[i].s, e, value }); i = next;
    } else {
      const w = t[i].w;
      if (w in ORDINAL && t[i + 1]?.w === 'hour') out.push({ s: t[i].s, e: t[i].e, value: ORDINAL[w] });   // the third hour
      else if (w === 'half') out.push({ s: t[i].s, e: t[i].e, value: 0.5 });
      else if (w in FRAC && (t[i + 1]?.w === 'part' || t[i + 1]?.w === 'of' || t[i + 1]?.w === 'deal' || t[i - 1]?.w === 'a')) out.push({ s: t[i].s, e: t[i].e, value: 1 / FRAC[w] });
      i++;
    }
  }
  return out;
}

// 절 하나에 나오는 수 값의 모음. "two cubits and a half"(2.5)처럼 단위를 건너 이어지는 반도 넣는다. 관사만 있으면 1이다.
export function numberSet(text) {
  const nums = findNumbersEn(text), set = new Set([1]);
  for (const n of nums) set.add(n.value);
  for (const m of text.matchAll(/\b([a-z]+) and an? half\b/gi)) {
    const before = nums.filter(n => n.e <= m.index + m[1].length && text.slice(n.e, m.index + m[1].length).trim().split(/\s+/).length <= 1).pop();
    set.add((before ? before.value : 1) + 0.5);
  }
  return set;
}

// 단위 낱말([s, e]) 앞뒤의 수를 읽는다. 돌려주는 구간은 수와 단위를 함께 싼다. 수가 없으면 qty 는 null 이다.
//   "two and a half cubits" · "two cubits and a half" · "half a shekel" · "the fourth part of an hin" · "two or three firkins"
export function readQuantityEn(text, s, e) {
  const nums = findNumbersEn(text).filter(n => n.e <= s);
  let qty = null, start = s, end = e;
  for (const n of nums.reverse()) {
    const gap = text.slice(n.e, s), half = /^ and (?:an?|one) half $/i.test(gap);
    if (n.value === 0.5 && nums.some(x => x.value >= 1 && /^ and an? $/i.test(text.slice(x.e, n.s)))) continue;   // two and a half 의 half
    if (!half && !/^[ -](?:(?:gold|silver|golden|other|great|long) )?$/i.test(gap) && !(n.value < 1 && /^ (?:parts? )?(?:of )?(?:(?:an?|one) )?$/i.test(gap))) continue;
    qty = half ? n.value + 0.5 : n.value; start = n.s;
    const low = nums.find(x => x.e < n.s && /^ or $/i.test(text.slice(x.e, n.s)));             // two or three, five and twenty or thirty
    if (low && low.value < qty) { qty = [low.value, qty]; start = low.s; }
    if (n.value < 1) { const a = /\b(?:the|an?) $/i.exec(text.slice(0, start)); if (a) start = a.index; }
    break;
  }
  if (qty == null && !/s$/i.test(text.slice(s, e))) { const a = /\ban? $/i.exec(text.slice(0, s)); if (a) { qty = 1; start = a.index; } }   // a talent, an homer
  const tail = /^ and half an? cubit\b|^ and (?:an?|one) half\b(?! (?:an? )?(?:homer|shekel|cubit|hin))/i.exec(text.slice(e));
  if (tail && (qty == null || (typeof qty === 'number' && qty >= 1))) { qty = (qty ?? 1) + 0.5; end = e + tail[0].length; }
  return { s: start, e: end, qty };
}
