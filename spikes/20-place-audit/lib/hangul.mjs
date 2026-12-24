// 한글 음절 다루기. 본문 글자는 읽기만 하고 바꾸지 않는다.

export const isHangul = ch => ch !== undefined && ch >= '\uac00' && ch <= '\ud7a3';

// 초성 19 · 중성 21 · 종성 28 (유니코드 한글 음절 배열 순서)
export const CHO = ['ㄱ', 'ㄲ', 'ㄴ', 'ㄷ', 'ㄸ', 'ㄹ', 'ㅁ', 'ㅂ', 'ㅃ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅉ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'];
export const JUNG = ['ㅏ', 'ㅐ', 'ㅑ', 'ㅒ', 'ㅓ', 'ㅔ', 'ㅕ', 'ㅖ', 'ㅗ', 'ㅘ', 'ㅙ', 'ㅚ', 'ㅛ', 'ㅜ', 'ㅝ', 'ㅞ', 'ㅟ', 'ㅠ', 'ㅡ', 'ㅢ', 'ㅣ'];
export const JONG = ['', 'ㄱ', 'ㄲ', 'ㄳ', 'ㄴ', 'ㄵ', 'ㄶ', 'ㄷ', 'ㄹ', 'ㄺ', 'ㄻ', 'ㄼ', 'ㄽ', 'ㄾ', 'ㄿ', 'ㅀ', 'ㅁ', 'ㅂ', 'ㅄ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'];

/** 음절 하나를 [초성, 중성, 종성] 자모로 푼다. 한글 음절이 아니면 null. */
export function decompose(ch) {
  if (!isHangul(ch)) return null;
  const code = ch.charCodeAt(0) - 0xac00;
  return [CHO[Math.floor(code / 588)], JUNG[Math.floor((code % 588) / 28)], JONG[code % 28]];
}

/** text[i]부터 이어지는 한글 음절 덩어리(공백·문장부호 전까지). build.py의 hangul_run과 같다. */
export function hangulRun(text, i) {
  let j = i;
  while (j < text.length && isHangul(text[j])) j++;
  return text.slice(i, j);
}

/** text[i] 바로 앞에서 끝나는 한글 음절 덩어리. */
export function hangulRunBefore(text, i) {
  let j = i;
  while (j > 0 && isHangul(text[j - 1])) j--;
  return text.slice(j, i);
}

/**
 * 어절(공백으로 나뉜 덩어리) 목록. 각 어절에서 한글 덩어리만 떼어 위치와 함께 돌려준다.
 * [{ s, e, word }] — word = text.slice(s, e), 한글 음절만으로 이루어진다.
 */
export function hangulWords(text) {
  const out = [];
  let i = 0;
  while (i < text.length) {
    if (!isHangul(text[i])) { i++; continue; }
    const word = hangulRun(text, i);
    out.push({ s: i, e: i + word.length, word });
    i += word.length;
  }
  return out;
}

// OSIS 책 약어 → 한글 약어 (web/data/index.json의 abbr과 같다. 표시에만 쓴다.)
export function koRef(osis, abbr) {
  const [b, c, v] = osis.split('.');
  return `${abbr[b] || b} ${c}:${v}`;
}
