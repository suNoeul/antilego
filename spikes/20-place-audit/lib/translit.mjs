// 음가 대조. 영문·히브리어·헬라어 이름과 개역한글 표기를 "소리 단위열"로 바꿔 서로 얼마나 닮았는지 잰다.
//
// 왜 필요한가: Spike 00 의 자동 매핑은 "그 장소의 절에 자주 나오는 낱말"을 골랐다. 그래서 같은 절의
// 다른 고유명사(`Hushah → 십브개`)나 일반 낱말(`Cabul 2 → 이러하뇨`)이 지명으로 붙었다.
// 개역한글의 지명은 대부분 음역이므로, 이름의 자음 뼈대가 맞는지 보면 이런 오답을 기계로 가릴 수 있다.
//
// 한계: 뜻으로 옮긴 지명(`Salt Sea → 염해`, `Fish Gate → 어문`)은 음가가 맞을 수 없다.
// 이 경우는 detect 쪽에서 "번역 지명"으로 따로 다룬다. 이 모듈은 닮음 점수만 낸다.
import { decompose, isHangul } from './hangul.mjs';

// ── 단위 ────────────────────────────────────────────────────────────────────
// 자음: K(ㄱㅋ·g k c q) T(ㄷㅌ·d t th) P(ㅂㅍ·b p ph f) S(ㅅㅈㅊ·s z sh ts) L(ㄹ·l) R(r) M N H
//       C = 영어 ch (K 또는 H), X = 받침 ㅅㅈㅊ (T 또는 S), V = 영어 v (W·P 와 가깝다), W = 반모음 w, G = 받침 ㅇ
// 모음: a e i o u, ə(ㅡ — 자음 사이를 잇는 약한 모음)
const VOWELS = new Set(['a', 'e', 'i', 'o', 'u', 'ə']);
export const isVowelUnit = u => VOWELS.has(u);

const CHO_UNIT = { ㄱ: 'K', ㄲ: 'K', ㅋ: 'K', ㄴ: 'N', ㄷ: 'T', ㄸ: 'T', ㅌ: 'T', ㄹ: 'L', ㅁ: 'M', ㅂ: 'P', ㅃ: 'P', ㅍ: 'P', ㅅ: 'S', ㅆ: 'S', ㅈ: 'S', ㅉ: 'S', ㅊ: 'S', ㅇ: '', ㅎ: 'H' };
const JUNG_UNIT = {
  ㅏ: ['a'], ㅐ: ['e'], ㅑ: ['a'], ㅒ: ['e'], ㅓ: ['e'], ㅔ: ['e'], ㅕ: ['e'], ㅖ: ['e'], ㅗ: ['o'], ㅛ: ['o'],
  ㅜ: ['u'], ㅠ: ['u'], ㅡ: ['ə'], ㅣ: ['i'], ㅚ: ['o'], ㅢ: ['i'],
  ㅘ: ['W', 'a'], ㅙ: ['W', 'e'], ㅝ: ['W', 'o'], ㅞ: ['W', 'e'], ㅟ: ['W', 'i'],
};
const JONG_UNIT = { '': '', ㄱ: 'K', ㄲ: 'K', ㅋ: 'K', ㄳ: 'K', ㄴ: 'N', ㄵ: 'N', ㄶ: 'N', ㄷ: 'T', ㅌ: 'T', ㄹ: 'L', ㄺ: 'L', ㄻ: 'L', ㄼ: 'L', ㄽ: 'L', ㄾ: 'L', ㄿ: 'L', ㅀ: 'L', ㅁ: 'M', ㅂ: 'P', ㅄ: 'P', ㅍ: 'P', ㅅ: 'X', ㅆ: 'X', ㅈ: 'X', ㅊ: 'X', ㅇ: 'G', ㅎ: 'H' };

/**
 * 이어진 같은 단위를 하나로 접는다(자음은 사이에 모음이 없을 때, 모음은 이어질 때). X 는 뒤따르는 T·S 에 흡수된다.
 * keepVowels = true 면 모음 이어짐을 접지 않는다 — `세구에` 와 `세구` 를 가려야 하는 조사 판정에 쓴다.
 */
function collapse(units, keepVowels = false) {
  const out = [];
  for (const u of units) {
    if (!u) continue;
    const prev = out[out.length - 1];
    if (prev === undefined) { out.push(u); continue; }
    if (isVowelUnit(u) && isVowelUnit(prev)) {
      if (keepVowels) { if (u !== prev || u !== 'ə') out.push(u); continue; }
      if (prev === 'ə') out[out.length - 1] = u;
      continue;
    }
    if (u === prev) continue;
    if (prev === 'X' && (u === 'T' || u === 'S')) { out[out.length - 1] = u; continue; }
    if ((prev === 'L' && u === 'R') || (prev === 'R' && u === 'L')) continue;
    out.push(u);
  }
  return out;
}

/** 한글 문자열 → 단위열. 한글이 아닌 글자(공백 등)는 건너뛴다. */
export function koUnits(s, keepVowels = false) {
  const units = [];
  for (const ch of s) {
    const d = decompose(ch);
    if (!d) continue;
    units.push(CHO_UNIT[d[0]]);
    for (const u of JUNG_UNIT[d[1]]) units.push(u);
    units.push(JONG_UNIT[d[2]]);
  }
  return collapse(units, keepVowels);
}

const EN_VOWEL = { a: 'a', e: 'e', i: 'i', o: 'o', u: 'u', y: 'i' };
const deaccent = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/æ/g, 'ae').replace(/œ/g, 'oe');

/** 영문 이름 → 단위열. 낱말 사이의 공백·붙임표는 건너뛴다. */
export function enUnits(name, keepVowels = false) {
  const s = deaccent(name.toLowerCase()).replace(/[^a-z]/g, '');
  const units = [];
  let i = 0;
  const at = k => s[k] || '';
  const isV = c => 'aeiou'.includes(c);
  while (i < s.length) {
    const c = s[i], n = at(i + 1), n2 = at(i + 2);
    if (c === 's' && n === 'c' && n2 === 'h') { units.push('S'); i += 3; continue; }
    if (c === 's' && n === 'h') { units.push('S'); i += 2; continue; }
    if (c === 'c' && n === 'h') { units.push('C'); i += 2; continue; }
    if (c === 'k' && n === 'h') { units.push('C'); i += 2; continue; }
    if (c === 'p' && n === 'h') { units.push('P'); i += 2; continue; }
    if (c === 't' && n === 'h') { units.push('T'); i += 2; continue; }
    if (c === 't' && (n === 'z' || n === 's')) { units.push('S'); i += 2; continue; }
    if (c === 'c' && n === 'k') { units.push('K'); i += 2; continue; }
    if (c === 'q' && n === 'u') { units.push('K'); i += 2; continue; }
    if (c === 'g' && n === 'h') { units.push('K'); i += 2; continue; }
    if (isV(c)) { units.push(EN_VOWEL[c]); i++; continue; }
    if (c === 'y') {                       // 자음 사이면 모음(Tyre·Lystra), 모음 앞이면 반모음
      if (i === s.length - 1) units.push('i');          // Italy · Bethany
      else if (!isV(n)) units.push('u');   // 헬라어 윕실론 — 개역한글은 주로 ㅜ 로 옮긴다 (두로·루스드라·구브로)
      i++; continue;
    }
    if (c === 'j') { i++; continue; }      // 요단·여리고 — 뒤 모음에 붙는 반모음
    if (c === 'h') {
      // 모음 뒤 낱말 끝의 h(-ah, -eh)는 소리가 없다
      if (i === s.length - 1 && isV(at(i - 1))) { i++; continue; }
      units.push('H'); i++; continue;
    }
    const one = { b: 'P', p: 'P', f: 'P', v: 'V', w: 'W', c: 'K', k: 'K', q: 'K', g: 'K', d: 'T', t: 'T', z: 'S', s: 'S', l: 'L', r: 'R', m: 'M', n: 'N' }[c];
    if (c === 'x') { units.push('K'); units.push('S'); i++; continue; }
    if (one) units.push(one);
    i++;
  }
  return collapse(units, keepVowels);
}

// 히브리어: 자음만 본다(모음 부호는 건너뛴다). ו 는 모음 부호(홀람·슈룩)가 붙으면 모음으로 본다.
const HE_CONS = { א: '', ע: '', ב: 'P', ג: 'K', ד: 'T', ה: 'H', ז: 'S', ח: 'C', ט: 'T', י: 'i', כ: 'C', ך: 'C', ל: 'L', מ: 'M', ם: 'M', נ: 'N', ן: 'N', ס: 'S', פ: 'P', ף: 'P', צ: 'S', ץ: 'S', ק: 'K', ר: 'R', שׁ: 'S', שׂ: 'S', ש: 'S', ת: 'T' };
export function heUnits(word) {
  const s = word.normalize('NFD');
  const units = [];
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === 'ו') {
      // 뒤에 홀람(ֹ)이나 다게쉬(ּ = 슈룩)가 오면 모음 o/u, 아니면 자음 w
      let j = i + 1, vowel = null;
      while (j < s.length && s[j] >= '\u0591' && s[j] <= '\u05c7') {
        if (s[j] === '\u05b9' || s[j] === '\u05ba') vowel = 'o';
        if (s[j] === '\u05bc') vowel = vowel || 'u';
        j++;
      }
      units.push(vowel || 'W');
      continue;
    }
    if (c === 'ה') {
      // 낱말 끝의 ה 는 소리가 없다(마피크 제외는 무시)
      let j = i + 1;
      while (j < s.length && s[j] >= '\u0591' && s[j] <= '\u05c7') j++;
      if (j >= s.length || !(s[j] >= 'א' && s[j] <= 'ת')) { units.push('a'); continue; }
      units.push('H'); continue;
    }
    if (c in HE_CONS) {
      const u = HE_CONS[c];
      units.push(u === '' ? 'a' : u);        // א ע 는 모음 자리
      if (u !== 'i' && u !== '') units.push('ə'); // 자음 뒤에는 약한 모음이 있다고 본다(부호를 읽지 않으므로)
      continue;
    }
    if (c === ' ' || c === '־') continue;
  }
  return collapse(units);
}

const GR = { α: 'a', ε: 'e', η: 'e', ι: 'i', ο: 'o', υ: 'u', ω: 'o', β: 'P', γ: 'K', δ: 'T', ζ: 'S', θ: 'T', κ: 'K', λ: 'L', μ: 'M', ν: 'N', ξ: 'KS', π: 'P', ρ: 'R', σ: 'S', ς: 'S', τ: 'T', φ: 'P', χ: 'K', ψ: 'PS' };
export function grUnits(word, keepVowels = false) {
  const s = word.normalize('NFD').toLowerCase();
  const units = [];
  let started = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === '\u0314' && !started) { units.unshift('H'); continue; }   // 거친 숨표 — 낱말 머리의 h
    if (c in GR) {
      if (c === 'γ' && 'γκξχ'.includes(s[i + 1] || '')) { units.push('N'); continue; }
      for (const u of GR[c]) units.push(u);
      continue;
    }
    if (c === '\u0314') { if (units.length <= 2) units.unshift('H'); }
  }
  // 거친 숨표는 첫 모음 뒤에 붙어 있다 — 위에서 머리에 H 를 놓았다
  return collapse(units, keepVowels);
}

// ── 비용 ────────────────────────────────────────────────────────────────────
const W_CONS = 1, W_VOWEL = 0.3;
const weight = u => (isVowelUnit(u) ? W_VOWEL : u === 'H' || u === 'W' || u === 'V' ? 0.6 : W_CONS);

function subCost(a, b) {         // a: 기준(영문 등), b: 한글
  if (a === b) return 0;
  const va = isVowelUnit(a), vb = isVowelUnit(b);
  if (va && vb) return a === 'ə' || b === 'ə' ? 0.03 : 0.12;
  if (va !== vb) return Infinity;                     // 자음↔모음 치환은 없다(지움+넣음으로 계산)
  const pair = a + b;
  if (a === 'C' && (b === 'K' || b === 'H')) return 0;
  if (b === 'X' && (a === 'T' || a === 'S')) return 0;
  if ((a === 'R' && b === 'L') || (a === 'L' && b === 'R')) return 0;
  if (a === 'V' && b === 'W') return 0;
  if (a === 'V' && b === 'P') return 0.25;
  if (a === 'W' && b === 'P') return 0.6;
  if (pair === 'NG' || pair === 'GN') return 0.3;
  if (pair === 'KH' || pair === 'HK') return 0.7;
  if (pair === 'ST' || pair === 'TS') return 0.7;
  if (pair === 'MN' || pair === 'NM') return 0.7;
  if (pair === 'XK' || pair === 'XP') return 0.8;
  return 1;
}

function delRef(units, i) {      // 기준 쪽 단위를 버리는 비용 (한글에 대응이 없다)
  const u = units[i];
  if (isVowelUnit(u)) return 0.25;
  if (u === 'H') return 0.3;
  if (u === 'W' || u === 'V') return 0.45;
  if (u === 'S' && i === units.length - 1) return 0.3;             // 헬라어 어미 -s (에베소·고린도)
  if (u === 'R' && i < units.length - 1 && !isVowelUnit(units[i + 1])) return 0.45;  // 다소·사데·더베
  if (u === 'N' && i === units.length - 1) return 0.6;             // -on/-um 어미
  return 1;
}

function insKo(units, j) {       // 한글 쪽에만 있는 단위의 비용
  const u = units[j];
  if (u === 'ə') return 0.03;
  if (isVowelUnit(u)) return 0.25;
  if (u === 'H') return 0.5;
  if (u === 'W') return 0.5;
  if (u === 'G') return 0.6;
  return 1;
}

/** 단위열 a(기준)와 b(한글)의 가중 편집 거리. */
export function distance(a, b) {
  const n = a.length, m = b.length;
  let prev = new Array(m + 1), cur = new Array(m + 1);
  prev[0] = 0;
  for (let j = 1; j <= m; j++) prev[j] = prev[j - 1] + insKo(b, j - 1);
  for (let i = 1; i <= n; i++) {
    cur[0] = prev[0] + delRef(a, i - 1);
    for (let j = 1; j <= m; j++) {
      const s = prev[j - 1] + subCost(a[i - 1], b[j - 1]);
      const d = prev[j] + delRef(a, i - 1);
      const ins = cur[j - 1] + insKo(b, j - 1);
      cur[j] = Math.min(s, d, ins);
    }
    [prev, cur] = [cur, prev];
  }
  return prev[m];
}

const totalWeight = units => units.reduce((acc, u) => acc + weight(u), 0);
export const consonantCount = units => units.filter(u => !isVowelUnit(u)).length;

/** 0..1. 두 단위열이 얼마나 닮았는가. 한쪽이 비면 0. */
export function unitSim(ref, ko) {
  if (!ref.length || !ko.length) return 0;
  const norm = Math.max(totalWeight(ref), totalWeight(ko));
  if (norm <= 0) return 0;
  return Math.max(0, 1 - distance(ref, ko) / norm);
}

// ── 이름 다루기 ──────────────────────────────────────────────────────────────
// 영문 지명에서 뜻으로 옮겨지는 낱말. 음가 대조에서는 떼고 본다 (Mount Seir ↔ 세일산 의 Seir 만 대조).
export const EN_GENERIC = new Set(['mount', 'mountain', 'mountains', 'mt', 'hill', 'hills', 'valley', 'brook', 'river', 'rivers',
  'sea', 'lake', 'waters', 'water', 'spring', 'springs', 'well', 'pool', 'gate', 'tower', 'wilderness', 'desert',
  'plain', 'plains', 'forest', 'wood', 'field', 'city', 'town', 'land', 'region', 'country', 'way', 'road',
  'highway', 'street', 'ascent', 'pass', 'rock', 'rocks', 'stone', 'oak', 'tree', 'garden', 'house', 'hall', 'portico',
  'quarter', 'district', 'island', 'coast', 'cave', 'camp', 'heights', 'slopes', 'of', 'the', 'in', 'at', 'and',
  'upper', 'lower', 'great', 'old', 'new', 'east', 'west', 'north', 'south', 'beyond', 'place', 'wadi', 'nahal',
  'tell', 'tel', 'fountain', 'territory', 'forum', 'port', 'harbor', 'stream', 'torrent', 'river', 'canal',
  'people', 'gates', 'square', 'threshing', 'floor', 'tomb', 'pass', 'cliff', 'crag', 'ridge', 'slope', 'ford', 'fords']);

const DISAMB = /\s+\d+$/;
export const baseName = en => (en || '').replace(DISAMB, '').trim();

const genericKey = w => deaccent(w.toLowerCase()).replace(/[’']s$/, '').replace(/[^a-z-]/g, '');

/** 영문 이름에서 고유명 부분만 남긴다. 전부 뜻 낱말이면 ''. */
export function properPart(name) {
  const words = baseName(name).split(/[\s]+/).filter(Boolean);
  return words.filter(w => !EN_GENERIC.has(genericKey(w))).join(' ');
}

/** 영문 이름에 들어 있는 뜻 낱말들 (소문자). 'Mount Seir' → ['mount'] */
export function genericWords(name) {
  return baseName(name).split(/[\s]+/).filter(Boolean).map(genericKey).filter(w => EN_GENERIC.has(w) && !['of', 'the', 'in', 'at', 'and'].includes(w));
}

// 뜻 낱말의 개역한글 대응. 두 군데에 쓴다.
//  (1) 이름 꼬리: `Mount Seir` 의 Mount 는 본문에서 `세일산` 의 `산` 으로 나타난다.
//  (2) 뜻으로 옮긴 지명: `Fish Gate → 어문`, `Valley of Salt → 염곡` 처럼 음가로는 맞출 수 없는 표기가
//      영문 이름의 뜻과 어긋나지 않는지 본다. 판정의 보조 근거일 뿐, 이것만으로 지명을 만들지 않는다.
export const GLOSS = {
  mount: ['산'], mountain: ['산'], mountains: ['산', '산지'], mt: ['산'], hill: ['산', '언덕'], hills: ['산', '산지'], heights: ['높은 곳', '산'],
  valley: ['골짜기', '곡', '골', '평지'], brook: ['시내', '시냇가'], river: ['강', '하수', '시내'], rivers: ['강', '하수'], stream: ['시내'], wadi: ['시내'],
  torrent: ['시내'], canal: ['강', '하수'],
  sea: ['바다', '해'], lake: ['호수', '바다'], waters: ['물', '물가'], water: ['물', '수'], spring: ['샘', '정'], springs: ['샘'], fountain: ['샘'],
  well: ['우물', '샘'], pool: ['못'], gate: ['문'], gates: ['문'], tower: ['망대', '대'], wilderness: ['광야', '들'], desert: ['광야', '사막'],
  plain: ['평지', '들', '평원'], plains: ['평지', '들'], forest: ['수풀', '삼림'], wood: ['수풀'], field: ['밭', '들'], city: ['성', '성읍'],
  town: ['성', '성읍'], land: ['땅'], region: ['지방', '땅'], country: ['지방', '땅'], territory: ['지경', '땅'], way: ['길'], road: ['길', '대로'],
  highway: ['대로', '큰길'], street: ['가', '거리'], ascent: ['비탈', '언덕', '고개'], pass: ['고개', '어귀', '나루'], ford: ['나루'], fords: ['나루'],
  rock: ['바위', '반석'], rocks: ['바위'], stone: ['돌', '석'], oak: ['상수리나무'], tree: ['나무'], garden: ['동산'], house: ['집', '전', '궁'],
  portico: ['행각'], quarter: ['구역'], district: ['구역', '지방'], island: ['섬'], coast: ['해변', '지경'], cave: ['굴'], camp: ['진'],
  cliff: ['바위'], crag: ['바위'], slope: ['비탈'], slopes: ['비탈', '경사지'], square: ['광장', '거리'], tomb: ['묘', '무덤'], floor: ['마당'], threshing: ['타작'],
  upper: ['윗', '위'], lower: ['아랫', '아래'], great: ['대', '큰'], old: ['옛'], new: ['새'], east: ['동'], west: ['서'], north: ['북'], south: ['남'],
  fish: ['어', '생선'], sheep: ['양'], horse: ['마', '말'], dung: ['분'], corner: ['모퉁이'], middle: ['중', '가운데'], salt: ['염', '소금'], red: ['홍'],
  king: ['왕'], kings: ['왕'], fair: ['미'], havens: ['항'], three: ['삼', '세'], taverns: ['관'], straight: ['직', '곧은'], dragon: ['용'],
  olives: ['감람'], olivet: ['감람'], beautiful: ['미'], skull: ['해골'], blood: ['피'], palms: ['종려'], holy: ['성', '거룩'], holiness: ['거룩'],
  inspection: ['함밉갓'], valley_gate: ['골짜기 문'], sun: ['해', '태양'], lions: ['사자'], second: ['제 이', '둘째'], pavement: ['박석'],
  destruction: ['장망'], david: ['다윗'], potsherd: ['하시드', '질그릇'], ovens: ['풀무'], hundred: ['함메아', '백'], guard: ['감옥', '시위'],
  prison: ['감옥'], foundation: ['기초'], ephraim: ['에브라임'], benjamin: ['베냐민'],
};

/**
 * 뜻으로 옮긴 표기인지 본다. 영문 이름의 낱말(기능어 제외)마다 GLOSS 대응이 표기 안에 있는지.
 * { words, hit, all } — all = 낱말이 하나 이상이고 모두 대응이 있다.
 */
export function glossMatch(name, ko) {
  const words = baseName(name).split(/[\s-]+/).filter(Boolean).map(genericKey).filter(w => w && !['of', 'the', 'in', 'at', 'and'].includes(w));
  let hit = 0;
  for (const w of words) if ((GLOSS[w] || []).some(k => ko.includes(k))) hit++;
  return { words: words.length, hit, all: words.length > 0 && hit === words.length };
}

/**
 * 이름 하나의 대조용 단위열들.
 *   proper : 뜻 낱말(Mount·Valley of …)을 뗀 고유명 부분
 *   full   : 원래 이름 전체 (proper 와 다를 때)
 *   swapped: 두 조각 이름의 순서를 바꾼 것 — 개역한글은 `Jabesh-gilead` 를 `길르앗 야베스` 로 적는다
 *   piece  : 붙임표·공백으로 나눈 조각 (part = true. 부분 일치를 볼 때만 쓴다)
 * 각 항목: { label, text, units, raw, part }  (raw = 모음 이어짐을 접지 않은 단위열)
 */
export function refForms(name) {
  const out = [];
  const base = baseName(name);
  const proper = properPart(base);
  const generics = genericWords(base);
  const push = (label, str, part) => {
    const units = enUnits(str);
    if (consonantCount(units) >= 1 || units.length >= 2) out.push({ label, text: str, units, raw: enUnits(str, true), part: !!part, generics });
  };
  if (proper) push('proper', proper);
  if (base !== proper && base) push('full', base);
  const pieces = (proper || base).split(/[\s-]+/).filter(p => p.length >= 2);
  if (pieces.length === 2) push('swapped', `${pieces[1]} ${pieces[0]}`);
  if (pieces.length > 1) for (const p of pieces) push('piece', p, true);
  return out;
}

/** 한글 후보와 이름 목록의 최고 닮음. { sim, ref, part } */
export function bestSim(koText, forms, { allowPieces = false } = {}) {
  const ku = koUnits(koText);
  let best = { sim: 0, ref: null, part: false };
  for (const f of forms) {
    if (f.part && !allowPieces) continue;
    const s = unitSim(f.units, ku);
    if (s > best.sim) best = { sim: s, ref: f.text, part: !!f.part };
  }
  return best;
}

export const hasHangul = s => [...s].some(isHangul);
