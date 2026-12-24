// spikes/01-web-prototype/build.py 의 개역한글 밑줄 규칙을 그대로 옮긴 것.
// 점검이 "빌드가 실제로 한 일"을 재현할 수 있어야 누락·겹침의 원인을 기계로 가릴 수 있다.
// 규칙을 바꾸지 않는다. build.py 가 바뀌면 이 파일도 같이 바꾸고 검사(lab.unit.mjs)가 재현 여부를 확인한다.
import { isHangul, hangulRun } from './hangul.mjs';

export const MIN_CONF = 0.6;
export const MIN_KO_LEN = 2;

// locate()의 "조사 제거 재시도"용 (build.py JOSA) — 긴 것부터. 파이썬 sorted는 안정 정렬이다.
const JOSA_RAW = ['까지', '부터', '에서', '에게', '으로', '에', '을', '를', '이', '가', '과', '와', '의', '로', '은', '는', '도'];
export const JOSA = stableSortByLenDesc(JOSA_RAW);

// 낱말 경계 규칙의 조사·보조사 (build.py JOSA_OK)
const JOSA_OK_RAW = [
  '으로부터', '에서부터', '에게로', '에게서', '에서는', '으로는', '이라도', '부터는',
  '에서', '으로', '에게', '까지', '부터', '이나', '이며', '이라', '이요', '라도',
  '보다', '처럼', '같이', '마다', '조차', '이든', '에는', '으로서', '니라', '더라',
  '로서', '로다', '밖에', '마저', '이란', '리로다', '리라',
  '에', '로', '을', '를', '이', '가', '과', '와', '의', '은', '는', '도',
  '나', '며', '라', '요', '든', '아', '야', '여', '니', '만', '뿐', '란',
];
// 파이썬: sorted(set(JOSA_OK), key=len, reverse=True) — 같은 길이끼리의 순서는 집합 순서라 정해져 있지 않지만,
// 같은 길이의 서로 다른 조각은 같은 자리에서 동시에 맞을 수 없으므로(길이가 같고 글자가 다르다) 결과에 영향이 없다.
export const JOSA_OK = stableSortByLenDesc([...new Set(JOSA_OK_RAW)]);

// 지명 + 보통명사 = 여전히 그 지명 (build.py SUFFIX_OK)
export const SUFFIX_OK = ['골짜기', '성읍', '광야', '산지', '지방', '바다', '시내', '평지', '고개',
  '수풀', '언덕', '사람', '거민', '동산', '산', '강', '성', '땅', '왕', '국',
  '골', '섬', '들', '못', '샘', '굴', '문', '해', '속', '길', '궁', '등'];

function stableSortByLenDesc(list) {
  return list.map((w, i) => [w, i]).sort((a, b) => b[0].length - a[0].length || a[1] - b[1]).map(x => x[0]);
}

/** 덩어리 전체가 JOSA_OK 조각의 이어붙임으로 쪼개지는가 (긴 조각 우선, 되돌아가지 않는다 — build.py와 같다). */
export function josaRunOk(run) {
  if (!run) return true;
  let i = 0;
  outer: while (i < run.length) {
    for (const j of JOSA_OK) {
      if (run.startsWith(j, i)) { i += j.length; continue outer; }
    }
    return false;
  }
  return true;
}

/** span 뒤의 한글 덩어리를 받아들일지. 어느 조항으로 통과했는지도 알려 준다. */
export function tailRule(run) {
  if (!run) return 'empty';
  if (josaRunOk(run)) return 'josa';
  if ('이여아야'.includes(run[0])) return 'copula';     // 서술격·호격 조사로 시작
  if (SUFFIX_OK.some(s => run.startsWith(s))) return 'suffix';   // 지명 + 보통명사
  return null;
}
export const tailOk = run => tailRule(run) !== null;

/** 조사 하나를 뗀 형태들 (긴 조사 우선). */
export function josaStripped(ko, minLen = MIN_KO_LEN) {
  const out = [];
  for (const j of JOSA) if (ko.endsWith(j) && ko.length - j.length >= minLen) out.push(ko.slice(0, -j.length));
  return out;
}

/** 겹치지 않는 전체 출현 위치 [[s, e]]. 낱말 경계 규칙을 통과한 것만. */
export function findAll(text, needle, ok = tailOk) {
  const spans = [];
  if (!needle) return spans;
  let i = 0;
  for (;;) {
    i = text.indexOf(needle, i);
    if (i < 0) return spans;
    const e = i + needle.length;
    if ((i === 0 || !isHangul(text[i - 1])) && ok(hangulRun(text, e))) { spans.push([i, e]); i = e; }
    else i += 1;
  }
}

/** 경계 규칙에 막힌 출현까지 모두 본다. [{ s, e, front, tail, rule }] — 누락 원인을 가릴 때 쓴다. */
export function findAllRaw(text, needle) {
  const out = [];
  if (!needle) return out;
  let i = 0;
  for (;;) {
    i = text.indexOf(needle, i);
    if (i < 0) return out;
    const e = i + needle.length;
    const front = i === 0 || !isHangul(text[i - 1]);
    const tail = hangulRun(text, e);
    out.push({ s: i, e, front, tail, rule: tailRule(tail) });
    i += 1;
  }
}

/** 스펙 밑줄 규칙 2. { spans, used } — 못 찾으면 { spans: [], used: null }. */
export function locate(text, ko, allowOne = false, ok = tailOk) {
  let spans = findAll(text, ko, ok);
  if (spans.length) return { spans, used: ko };
  for (const cand of josaStripped(ko, allowOne ? 1 : MIN_KO_LEN)) {
    spans = findAll(text, cand, ok);
    if (spans.length) return { spans, used: cand };
  }
  return { spans: [], used: null };
}

/** [[s, e, pid]] → 겹치지 않는 목록. 긴 것이 이긴다. s 오름차순. */
export function resolveOverlaps(cands) {
  const sorted = [...cands].sort((a, b) => (b[1] - b[0]) - (a[1] - a[0]) || a[0] - b[0] || (a[2] < b[2] ? -1 : a[2] > b[2] ? 1 : 0));
  const taken = [];
  for (const c of sorted) if (taken.every(t => c[1] <= t[0] || c[0] >= t[1])) taken.push(c);
  return taken.sort((a, b) => a[0] - b[0] || a[1] - b[1] || (a[2] < b[2] ? -1 : a[2] > b[2] ? 1 : 0));
}

/**
 * build.py load_places_ko(): 자동 매핑에 수동 오버라이드를 덮는다.
 * { koMap, suppressed:Set, oneSyl:Set }
 */
export function applyOverrides(auto, overrides) {
  const koMap = {};
  for (const [pid, v] of Object.entries(auto)) koMap[pid] = { ...v };
  const suppressed = new Set(), oneSyl = new Set();
  for (const pid of Object.keys(overrides || {}).sort()) {
    const o = overrides[pid];
    const entry = { ...(koMap[pid] || {}) };
    entry.ko = o.ko;
    entry.confidence = o.conf || 0.0;
    entry.source = 'manual';
    if (o.alt) entry.alt = o.alt;         // (제안) 표기 이형 — 지금의 build.py 에는 없다. 적용 계획의 모의 실행에만 쓴다.
    if (o.skip) entry.skip = o.skip;      // (제안) 절 단위 제외
    if (o.at) entry.at = o.at;            // (제안) 원자료의 절 목록에 더할 절
    koMap[pid] = entry;
    if (o.ko === null || o.ko === undefined) suppressed.add(pid);
    else if (o.ko.length === 1 && (o.conf || 0.0) >= 1.0) oneSyl.add(pid);
  }
  return { koMap, suppressed, oneSyl };
}

/**
 * build.py main()의 밑줄 부분. 본문·OpenBible 절 목록·ko 사전으로 mention을 다시 만든다.
 *   text       : { osis: 본문 }
 *   places     : [{ id, verses:[osis], hasCoord }]  (id 오름차순으로 돈다)
 *   koMap      : applyOverrides 의 결과
 * 반환 { mentions: Map osis→[[s,e,pid]], status: Map `${pid}|${osis}` → 상태 }
 *   상태: 'no_ko' | 'low_conf' | 'no_coord' | 'no_verse' | 'not_found' | 'located' | 'overlap_lost'
 */
export function simulate(text, places, koMap, oneSyl = new Set(), opts = {}) {
  // (제안 규칙) 꼬리에 더 허용할 말. 예: ['인'] → 갈대아인·애굽인의 `갈대아`·`애굽`
  const ok = opts.extraTail ? run => tailOk(run) || opts.extraTail.some(x => run.startsWith(x)) : tailOk;
  const cand = new Map();
  const status = new Map();
  for (const p of [...places].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))) {
    const km = koMap[p.id] || {};
    const ko = km.ko, conf = km.confidence || 0.0;
    const forms = opts.useAlt && ko ? [ko, ...(km.alt || [])] : [ko];
    const skip = opts.useAlt && km.skip ? new Set(km.skip) : null;     // 'Gen.11.31' 절 전체, 'Gen.11.31#1' 첫 번째 출현만
    for (const osis of opts.useAlt && km.at ? [...p.verses, ...km.at.filter(o => !p.verses.includes(o))] : p.verses) {
      const key = `${p.id}|${osis}`;
      if (!ko) { status.set(key, 'no_ko'); continue; }
      if (conf < MIN_CONF) { status.set(key, 'low_conf'); continue; }
      if (!p.hasCoord) { status.set(key, 'no_coord'); continue; }
      const t = text[osis];
      if (t === undefined) { status.set(key, 'no_verse'); continue; }
      if (skip && skip.has(osis)) { status.set(key, 'skipped'); continue; }
      let spans = [];
      if (forms.length === 1) spans = locate(t, ko, oneSyl.has(p.id), ok).spans;
      else {
        // (제안 규칙) 표기 이형: 모든 표기의 출현을 모은다. 같은 장소 안에서 겹치면 긴 것만 남긴다.
        const own = [];
        for (const f of forms) for (const [s, e] of findAll(t, f, ok)) own.push([s, e, p.id]);
        spans = resolveOverlaps(own).map(([s, e]) => [s, e]);
        if (!spans.length) spans = locate(t, ko, oneSyl.has(p.id), ok).spans;
      }
      if (!spans.length) { status.set(key, 'not_found'); continue; }
      if (skip) spans = [...spans].sort((a, b) => a[0] - b[0]).filter((_, k) => !skip.has(`${osis}#${k + 1}`));
      if (!spans.length) { status.set(key, 'skipped'); continue; }
      status.set(key, 'located');
      if (!cand.has(osis)) cand.set(osis, []);
      for (const [s, e] of spans) cand.get(osis).push([s, e, p.id]);
    }
  }
  const mentions = new Map();
  for (const [osis, cs] of cand) {
    const kept = resolveOverlaps(cs);
    mentions.set(osis, kept);
    const alive = new Set(kept.map(k => k[2]));
    for (const c of cs) if (!alive.has(c[2])) status.set(`${c[2]}|${osis}`, 'overlap_lost');
  }
  return { mentions, status, candidates: cand };
}
