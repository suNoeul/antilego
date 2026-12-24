// Spike 20 점검 스크립트의 핵심 판정 함수 검사. 브라우저도 외부망도 data/raw 도 쓰지 않는다(CI 에서 그대로 돈다).
// 예문은 개역한글 본문에서 그대로 옮긴 것이다. 매핑 사전이나 web/data 의 밑줄이 나중에 고쳐져도
// 이 검사가 깨지지 않도록, 바뀔 수 있는 데이터가 아니라 함수와 "변하지 않는 본문"만 시험한다.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { decompose, hangulRun, hangulRunBefore, hangulWords, koRef } from '../lib/hangul.mjs';
import { JOSA, JOSA_OK, SUFFIX_OK, MIN_CONF, josaRunOk, tailRule, findAll, findAllRaw, josaStripped, locate,
  resolveOverlaps, applyOverrides, simulate } from '../lib/rules.mjs';
import { koUnits, enUnits, heUnits, grUnits, unitSim, refForms, properPart, baseName, glossMatch } from '../lib/translit.mjs';
import { nameSim, josaContaminated, josaStems, koCores, indexTipnr, linkTipnr, placeForms } from '../lib/names.mjs';
import { parseTipnr, tipnrForms } from '../lib/sources.mjs';
import { bestSpan, spanCandidates, expectedGenerics } from '../lib/search.mjs';
import { findAllEn, locateEn, simulateEn, withoutOthersNames, plainName } from '../lib/english.mjs';
import { judgeKo, namedCount, borrowedKo } from '../lib/detect.mjs';
import { judgeCoord, km } from '../lib/coords.mjs';
import { classify, askSpecs, asOverride, applied, wrongNow, diffByPlace } from '../lib/review.mjs';
import { quote } from '../lib/markdown.mjs';
import { mergeDraft } from '../draft.mjs';
import { compareMentions, compareRefs } from '../lib/context.mjs';

let checks = 0;
const equal = (a, b, label) => { assert.deepEqual(a, b, label); checks++; };
const ok = (v, label) => { assert.ok(v, label); checks++; };

// ── 한글 다루기 ─────────────────────────────────────────────────────────────
equal(decompose('벧'), ['ㅂ', 'ㅔ', 'ㄷ'], '음절을 자모로 푼다');
equal(decompose('A'), null, '한글이 아니면 null');
equal(hangulRun('요단강을 건너', 2), '강을', '뒤로 이어지는 한글');
equal(hangulRunBefore('(엘벧엘', 2), '엘', '앞으로 이어지는 한글');
equal(hangulWords('가사, 아스글론과').map(w => [w.s, w.e, w.word]), [[0, 2, '가사'], [4, 9, '아스글론과']], '어절 위치');
equal(koRef('Gen.14.3', { Gen: '창' }), '창 14:3', '절 표기');

// ── 빌드 규칙의 재현 (build.py tail_ok · find_all · locate · resolve_overlaps) ──────
equal(MIN_CONF, 0.6, '신뢰도 문턱');
ok(JOSA.indexOf('에서') < JOSA.indexOf('에') && JOSA_OK.indexOf('에서부터') < JOSA_OK.indexOf('에서'), '긴 조사부터 본다');
ok(!SUFFIX_OK.includes('인') && !JOSA_OK.includes('인'), '사람을 가리키는 인 은 넣지 않는다');
for (const [run, rule] of [['', 'empty'], ['에서부터', 'josa'], ['까지리로다', 'josa'], ['이니라', 'josa'], ['이라고도', 'copula'],
  ['강을', 'suffix'], ['왕과', 'suffix'], ['인들과', null], ['론', null], ['벧마아가', null]]) equal(tailRule(run), rule, `꼬리 ${run || '(없음)'}`);
ok(josaRunOk('까지요') && !josaRunOk('인에게'), '조사의 이어붙임');
equal(findAll('워단과 야완은 단에서', '단'), [[8, 9]], '낱말 가운데의 단 은 버린다');
equal(findAll('유대인들과 유대에서', '유대'), [[6, 8]], '유대인 은 버리고 유대 만 남긴다');
equal(findAllRaw('유대인들과 유대에서', '유대').map(x => x.rule), [null, 'josa'], '막힌 자리도 이유와 함께 본다');
equal(josaStripped('호르산에'), ['호르산'], '조사 하나를 뗀 형태');
equal(josaStripped('단에'), [], '뗀 뒤 1음절은 쓰지 않는다');
equal(josaStripped('단에', 1), ['단'], '확정된 1음절 지명만 예외');
equal(locate('바울이 앗소로 갔다', '앗소에서'), { spans: [[4, 6]], used: '앗소' }, '조사 제거 재시도');
equal(locate('바울이 앗소에서 만나', '앗소에서'), { spans: [[4, 8]], used: '앗소에서' }, '조사가 붙은 표기는 넓게 잡힌다');
equal(resolveOverlaps([[0, 2, 'b'], [0, 5, 'a'], [7, 9, 'b'], [7, 9, 'a']]), [[0, 5, 'a'], [7, 9, 'a']], '긴 것이 이기고, 같으면 id 순서');
{
  const { koMap, suppressed, oneSyl } = applyOverrides(
    { p1: { ko: '브엘세바', confidence: 0.7 }, p2: { ko: '소바', confidence: 0.9 }, p3: { ko: '아이', confidence: 0.4 } },
    { p1: { ko: '단', conf: 1.0 }, p2: { ko: null, conf: 0 } });
  equal([koMap.p1.ko, koMap.p1.source, [...oneSyl]], ['단', 'manual', ['p1']], '수동 오버라이드가 덮는다');
  equal([...suppressed], ['p2'], 'ko 가 null 이면 억제');
  const text = { 'X.1.1': '단에서 브엘세바까지', 'X.1.2': '소바 왕', 'X.1.3': '아이 성' };
  const sim = simulate(text, [
    { id: 'p1', verses: ['X.1.1', 'X.1.9'], hasCoord: true }, { id: 'p2', verses: ['X.1.2'], hasCoord: true },
    { id: 'p3', verses: ['X.1.3'], hasCoord: true }, { id: 'p4', verses: ['X.1.3'], hasCoord: false }], koMap, oneSyl);
  equal(sim.mentions.get('X.1.1'), [[0, 1, 'p1']], '빌드와 같은 밑줄');
  equal(['p1|X.1.9', 'p2|X.1.2', 'p3|X.1.3', 'p4|X.1.3'].map(k => sim.status.get(k)), ['no_verse', 'no_ko', 'low_conf', 'no_ko'], '빠진 이유');
}
// (제안 규칙) 표기 이형과 절 제외는 적용 계획의 모의 실행에서만 켠다.
{
  const places = [{ id: 'k', verses: ['X.1.1', 'X.1.2', 'X.1.3'], hasCoord: true }];
  const text = { 'X.1.1': '기럇여아림에서', 'X.1.2': '기럇 여아림의', 'X.1.3': '기럇여아림의 아비 소발' };
  const koMap = { k: { ko: '기럇여아림', confidence: 1, alt: ['기럇 여아림'], skip: ['X.1.3'] } };
  equal(simulate(text, places, koMap).status.get('k|X.1.2'), 'not_found', '지금의 빌드는 표기 하나만 안다');
  const s = simulate(text, places, koMap, new Set(), { useAlt: true });
  equal([s.status.get('k|X.1.2'), s.status.get('k|X.1.3')], ['located', 'skipped'], '제안: 표기 이형과 절 제외');
}
{
  // 창 11:31: 앞의 하란은 사람, 뒤의 하란이 지명이다. 출현 단위로 뺀다.
  const text = { 'Gen.11.31': '데라가 그 아들 아브람과 하란의 아들 그 손자 롯과 하란에 이르러', 'Luke.23.51': '그는 유대인의 동네 아리마대 사람이요', 'Isa.48.14': '그의 팔이 갈대아인에게 임할 것이라' };
  const run = (pid, km, verses, opts) => simulate(text, [{ id: pid, verses, hasCoord: true }], { [pid]: { confidence: 1, ...km } }, new Set(), { useAlt: true, ...opts }).mentions;
  const second = text['Gen.11.31'].lastIndexOf('하란');
  equal(run('h', { ko: '하란', skip: ['Gen.11.31#1'] }, ['Gen.11.31']).get('Gen.11.31'), [[second, second + 2, 'h']], '제안: 출현 단위 제외');
  equal(run('a', { ko: '아리마대', at: ['Luke.23.51'] }, ['Luke.23.50']).get('Luke.23.51')?.length, 1, '제안: 원자료의 목록에 없는 절을 더한다');
  equal(run('c', { ko: '갈대아' }, ['Isa.48.14']).size, 0, '지금의 규칙은 갈대아인 을 버린다');
  equal(run('c', { ko: '갈대아' }, ['Isa.48.14'], { extraTail: ['인'] }).get('Isa.48.14')?.map(m => [m[0], m[1]]), [[6, 9]], '제안: …인 을 꼬리로 받는다');
}

// ── 음가 대조 ───────────────────────────────────────────────────────────────
equal(baseName('Kedesh 2'), 'Kedesh', '동명이지 번호를 뗀다');
equal(properPart('Valley of Siddim'), 'Siddim', '뜻 낱말을 뗀다');
equal(koUnits('여리고'), enUnits('Jericho').map(u => (u === 'R' ? 'L' : u === 'C' ? 'K' : u)), '단위열');
ok(unitSim(heUnits('חֶבְרוֹן'), koUnits('헤브론')) > 0.8, '히브리어 자음 뼈대');
ok(unitSim(grUnits('Ἔφεσος'), koUnits('에베소')) > 0.8, '헬라어');
// 개역한글의 바른 표기는 0.65 이상, 자동 매핑이 잘못 고른 낱말은 0.6 미만으로 갈린다.
for (const [en, ko] of [['Jerusalem', '예루살렘'], ['Egypt', '애굽'], ['Tyre', '두로'], ['Damascus', '다메섹'], ['Hushah', '후사'],
  ['Kiriath-jearim', '기럇여아림'], ['Jabesh-gilead', '길르앗 야베스'], ['Mount Seir', '세일산'], ['Patmos', '밧모'], ['Chorazin', '고라신'],
  ['Tahpanhes', '다바네스'], ['Beer-lahai-roi', '브엘라해로이'], ['Cnidus', '니도'], ['Euphrates', '유브라데'], ['Colossae', '골로새'], ['Spain', '서바나']])
  ok(nameSim(ko, refForms(en)).sim >= 0.65, `${en} = ${ko}`);
for (const [en, ko] of [['Hushah', '십브개'], ['Patmos', '동참하는'], ['Chorazin', '회개하였으리라'], ['Gadara', '없을만하더라'], ['Lod', '오노'],
  ['Dan', '브엘세바'], ['Kedesh', '잇난'], ['Rhodes', '오목'], ['Ramah', '아다마'], ['Debir', '엔로겔'], ['Cappadocia', '본도'], ['Baal-zephon', '비하히롯']])
  ok(nameSim(ko, refForms(en)).sim < 0.6, `${en} ≠ ${ko}`);
ok(koCores('바산의 산').includes('바산') && koCores('소렉 골짜기').includes('소렉'), '보통명사 꼬리를 뗀 이름');
ok(josaStems('앗소에서').includes('앗소'), '조사를 뗀 후보');
for (const [en, ko, stem] of [['Assos', '앗소에서', '앗소'], ['Ezem', '에셈과', '에셈'], ['Nain', '나인이란', '나인'], ['Rehoboth-Ir', '르호보딜과', '르호보딜']])
  equal(josaContaminated(ko, refForms(en))?.stem, stem, `${ko} 의 조사`);
for (const [en, ko] of [['Corinth', '고린도'], ['Megiddo', '므깃도'], ['Pisgah', '비스가'], ['Azekah', '아세가'], ['Cyprus', '구브로']])
  equal(josaContaminated(ko, refForms(en)), null, `${ko} 는 조사가 아니다`);
ok(glossMatch('Fish Gate', '어문').all && !glossMatch('Fish Gate', '분문').all, '뜻으로 옮긴 지명');

// ── 원자료 읽기 ─────────────────────────────────────────────────────────────
equal(tipnrForms('Kiriath-jearim =ESV; Kirjath-jearim =KJV'), ['Kiriath-jearim', 'Kirjath-jearim'], 'TIPNR 표기 칸');
equal(tipnrForms('(Mount )Zion =ESV,NIV; Sion =KJV'), ['Mount Zion', 'Zion', 'Sion'], 'TIPNR 괄호 표기');
const TIPNR = [
  '$========== PERSON(s)', 'Haran@Gen.11.26-=H2039\tA man', '– Named\tHaran\tH2039«H2039=הָרָן\tHaran =ESV\tGen.11.26; Gen.11.31',
  '$========== PLACE', 'Haran@Gen.11.31-Act=H2771\tA town', '– Named\tHaran\tH2771«H2771=חָרָן\tHaran =ESV; Charran =KJV\tGen.11.31; Act.7.2',
].join('\n');
const recs = parseTipnr(TIPNR);
equal(recs.map(r => [r.kind, r.name, r.subs[0].refs.length]), [['PERSON', 'Haran', 2], ['PLACE', 'Haran', 2]], '사람과 장소를 가른다');
{
  const tix = indexTipnr(recs);
  equal(tix.byVerse.get('Gen.11.31').map(x => x.rec.kind), ['PERSON', 'PLACE'], '한 절의 사람과 장소');
  const place = { id: 'h', en: 'Haran', names: { Haran: 10 }, tipnrIds: ['Haran@Gen.11.31'], verses: [{ osis: 'Gen.11.31' }, { osis: 'Acts.7.2' }] };
  const links = linkTipnr(place, tix);
  equal(links.map(l => [l.rec.kind, l.how]), [['PLACE', 'id']], '연결은 장소 쪽');
  ok(placeForms(place, links, {}).some(f => f.text === 'Charran'), 'TIPNR 의 옛 철자도 이름으로 쓴다');
}

// ── 본문에서 이름 찾기 ───────────────────────────────────────────────────────
const find = (text, en) => bestSpan(text, refForms(en), { minSim: 0.65 });
equal(find('이는 십브개가 후사 사람이라', 'Hushah')?.text, '후사', '같은 절의 다른 이름이 아니라 제 이름을 찾는다');
equal(find('기럇 여아림의 산지로', 'Kiriath-jearim')?.text, '기럇 여아림', '띄어 쓴 이름');
equal(find('저희 가운데서 떠나매', 'Areopagus'), null, '이름이 없으면 없다고 한다');
ok(spanCandidates('요단강을', 1).some(c => c.text === '요단') && !spanCandidates('유대인들', 1).some(c => c.text === '유대'), '빌드가 그을 수 있는 토막만 본다');
ok(expectedGenerics(refForms('Mount Seir')).includes('산'), '이름에 든 뜻 낱말의 한글 꼬리');

// ── 영어 역본 (versions.py 의 규칙) ──────────────────────────────────────────
{
  const v = 'he turned aside into the parts of Galilee, for Archelaus did reign in Judaea';
  equal(findAllEn('Judaea and Judaeans', 'Judaea').length, 1, '영어 낱말 경계');
  const idx = { j: { names: ['Judea', 'Judaea', 'Galilee'], namesCi: [], primary: 'Judea' }, g: { names: ['Galilee'], namesCi: [], primary: 'Galilee' } };
  equal(locateEn(v, idx.j).name, 'Galilee', '지금은 가장 긴 별칭을 골라 유대를 Galilee 에 잇는다');
  equal(withoutOthersNames(idx.j, 'Judea 1', ['Galilee 1']).names, ['Judea', 'Judaea'], '제안: 같은 절에 있는 다른 장소의 이름은 쓰지 않는다');
  const ob = new Map([['j', { en: 'Judea 1', verses: [{ osis: 'M' }] }], ['g', { en: 'Galilee 1', verses: [{ osis: 'M' }] }]]), names = new Map(Object.entries(idx)), byVerse = new Map([['M', ['j', 'g']]]);
  const links = opts => simulateEn({ M: v }, ['g', 'j'], ob, names, opts).mentions.get('M').map(m => [v.slice(m[0], m[1]), m[2]]);
  equal(links({ ownFirst: true, byVerse }), [['Galilee', 'g'], ['Judaea', 'j']], '제안 규칙을 켜면 둘 다 제자리를 찾는다');
  equal(plainName('Kedesh 2'), 'kedesh', '번호를 뗀 이름');
}

// ── 판정 ────────────────────────────────────────────────────────────────────
const place = (en, ko, extra = {}) => ({ id: en, en, ko, forms: refForms(en), generics: [], place: { names: { [en]: 10 }, verses: [] }, ...extra });
for (const [en, ko, verdict] of [['Salamis', '수종자', 'wrong'], ['Salamis', '살라미', 'ok'], ['Antioch 2', '이고니온', 'wrong'], ['Seleucia', '실루기아에', 'josa'], ['Fish Gate', '어문', 'gloss'], ['Attalia', null, 'none']])
  equal(judgeKo(place(en, ko)).verdict, verdict, `${en} 의 표기 ${ko}`);
equal([namedCount({ inst: { name: 7, common_noun: 3 } }), namedCount({ inst: { common_noun: 10 } }), namedCount({ inst: { name: 6, partial: 4 } })], [7, 0, 10], '이름으로 부른 번역의 수');
{
  const text = { 'Gen.28.19': '그곳 이름을 벧엘이라 하였더라 이 성의 본 이름은 루스더라' };
  const luz = place('Luz', '벧엘', { place: { names: { Luz: 10, Bethel: 2 }, verses: [{ osis: 'Gen.28.19' }] }, forms: [...refForms('Luz'), ...refForms('Bethel')] });
  const ctx = { web: { text: { krv: text } }, byVerse: new Map(), info: new Map() };
  equal(judgeKo(luz).verdict, 'ok', '별칭까지 보면 맞아 보인다');
  equal(borrowedKo(ctx, luz)?.text, '루스', '같은 절에 대표 이름이 따로 있으면 남의 이름을 빌린 것으로 본다');
}
equal(classify({ displayed: true, ko: '수종자' }, 'wrong', { act: 'fix' }, '살라미', []), { type: '오탐', sub: '다른 낱말' }, '다른 낱말');
equal(classify({ displayed: true, ko: '실루기아에' }, 'josa', null, '실루기아', []), { type: '경계', sub: '조사 포함' }, '조사');
equal(classify({ displayed: true, ko: '라못' }, 'weak', { act: 'fix', boundary: true }, '길르앗 라못', []), { type: '경계', sub: '이름 일부' }, '이름 일부');
equal(classify({ displayed: false, ko: '유브라데', conf: 0.5 }, 'ok', { act: 'fix' }, '유브라데', []), { type: '누락', sub: '신뢰도' }, '문턱 미달');
{
  const ask = (rec, info, more = {}) => askSpecs({ rec, info, ko: info.ko, alt: [], skip: [], verses: null, ...more });
  equal(ask('hide', { displayed: true, ko: '동방' }), { rec: { ko: null }, other: null }, '판정: 표시하지 않기를 권하고, 아니면 지금 그대로');
  equal(ask('hide', { displayed: false, ko: '성소' }), { rec: null, other: { ko: '성소', alt: [], skip: [] } }, '판정: 지금처럼 숨기고, 아니면 표시');
  equal(ask('skip', { displayed: true, ko: '실로' }, { verses: ['Gen.49.10'] }).rec.skip, ['Gen.49.10'], '판정: 그 절만 뺀다');
  equal(ask('keep', { displayed: true, ko: '구브로' }, { alt: ['깃딤'] }), { rec: null, other: { ko: '구브로', alt: ['깃딤'], skip: [] } }, '판정: 더하지 않기를 권한다');
  equal(asOverride({ ko: null }).cat, 'suppress', '표시하지 않는 항목의 꼴');
  const e = { act: 'fix', ko: '루스', alt: ['루즈'], skip: [], at: [] };
  equal([applied(e, { ko: '루스', alt: ['루즈'] }), applied(e, { ko: '루스' }), applied(e, { ko: '벧엘' }), applied(e, undefined)], [true, false, false, false], '사전에 그대로 들어간 제안만 끝난 것으로 본다');
  equal(applied({ ...e, alt: [], info: { displayed: true, ko: '루스' } }, undefined), true, '가려져 있던 맞는 표기가 드러난 곳에는 할 일이 없다');
  equal([{ verdict: 'wrong' }, { verdict: 'ok' }].map(verdict => wrongNow({ act: 'ask', info: { displayed: true }, verdict })), [true, false], '판정 전이라도 틀린 밑줄은 가려낸다');
  equal([applied({ ...e, ko: null }, { ko: null }), applied({ ...e, act: 'ask' }, { ko: '루스', alt: ['루즈'] })], [true, false], '표시하지 않기로 한 곳은 끝난 것이고, 판정 항목은 남는다');
}
{
  const m = (...x) => new Map([['X', x]]);
  const d = diffByPlace(m([0, 2, 'a'], [5, 7, 'b']), m([0, 5, 'a'], [8, 9, 'c']));
  equal([d.get('a').widened, d.get('b').removed, d.get('c').added], [1, 1, 1], '바뀐 밑줄을 넓어짐·뺌·더함으로 가른다');
}
{
  const ident = (i, voteAverage, timeTotal, lonlat, special) => ({ i, voteAverage, timeTotal, voteCount: 1, voteTotal: 1, special, res: lonlat ? [{ lonlat }] : [] });
  const chosen = { ident: 0, lon: 35, lat: 31 };
  equal(judgeCoord({ chosen, idents: [ident(0, 30, -99, [35, 31]), ident(1, 20, 836, [35.05, 31.1])] }).grade, 'other', '문헌이 더 지지하는 후보가 따로 있다');
  equal(judgeCoord({ chosen, idents: [ident(0, 30, 131, [35, 31]), ident(1, 20, 447, null, 'unknown_place')] }).grade, 'unknown', '1순위가 위치 모름');
  equal(judgeCoord({ chosen, idents: [ident(0, 30, 900, [35, 31])] }).grade, 'ok', '이견이 없다');
  ok(Math.abs(km([35, 31], [35, 32]) - 111.2) < 0.5, '거리');
}
equal(quote({ text: '브엘세바와 에셈과 돌랏과', mark: [[6, 8]], now: [[6, 9]] }), '브엘세바와 **에셈**~~과~~ 돌랏과', '인용: 조사만 취소선');

// ── 배포된 자료와의 대조 ─────────────────────────────────────────────────────
{
  const web = { 'Gen.2.8': [{ s: 9, e: 11, p: 'eden' }], 'Gen.2.10': [{ s: 3, e: 5, p: 'eden' }, { s: 7, e: 9, p: 'eden' }] };
  equal(compareMentions(new Map([['Gen.2.8', [[9, 11, 'eden']]], ['Gen.2.10', [[3, 5, 'eden']]]]), web), { mentions: 2, diffVerses: 1 }, '밑줄 하나가 빠진 절을 센다');
  equal(compareRefs({ krv: { eden: [['Gen', 2, 8], ['Gen', 2, 10]] } }, { krv: web }), { krv: { pairs: 2, missing: 0, extra: 0 } }, '색인: 같은 절의 두 밑줄은 한 짝이다');
  equal(compareRefs({ krv: { eden: [['Gen', 2, 8]], nod: [['Gen', 4, 16]] } }, { krv: web }), { krv: { pairs: 2, missing: 1, extra: 1 } }, '색인: 빠진 짝과 남는 짝을 센다');
}

// ── 사전 초안 ───────────────────────────────────────────────────────────────
{
  const file = 'data/derived/places.ko.overrides.json', c = (id, key, entry, more = {}) => ({ id, confidence: '상', needs_decision: false, proposal: { file, key, entry }, ...more });
  const list = [c('D2-001', 'a', { ko: '가', alt: ['나'] }), c('D2-002', 'b', { ko: '다' }, { needs_decision: true }), c('D2-003', 'c', { ko: '라' }, { confidence: '하' }), { ...c('D2-004', 'd', { lon: 1 }), proposal: { file: 'data/derived/places.coords.overrides.json', key: 'd', entry: { lon: 1 } } }];
  equal(mergeDraft({ z: { ko: '옛' } }, list, { confidence: ['상'] }), { overrides: { z: { ko: '옛' }, a: { ko: '가', alt: ['나'] } }, used: ['D2-001'] }, '확신과 판정 여부로 고르고, 좌표 후보는 섞지 않는다');
  equal(mergeDraft({}, list, { plain: true, withAsk: true, except: ['D2-003'] }).overrides, { a: { ko: '가' }, b: { ko: '다' } }, '지금의 빌더용: 이형 키를 뺀다');
  const group = { id: 'D2-009', confidence: '중', needs_decision: true, proposal: { file, entry: null, entries: { a: { ko: '옛', skip: ['Rev.3.12'] }, n: { cat: 'suppress', conf: 0, ko: null }, j: { ko: '유', at: ['Mark.3.8'] } } } };
  equal(mergeDraft({ j: { ko: '유대', at: ['Luke.4.44'] } }, [group, ...list], { withAsk: true, confidence: ['상', '중'] }).overrides,
    { j: { ko: '유대', at: ['Luke.4.44', 'Mark.3.8'] }, a: { ko: '가', alt: ['나'], skip: ['Rev.3.12'] }, b: { ko: '다' }, n: { cat: 'suppress', conf: 0, ko: null } }, '해석 묶음은 이미 고친 표기를 지키고 절만 합친다');
  equal(mergeDraft({}, [group], {}).used, [], '판정 전의 묶음은 넣지 않는다');
  const wrong = { id: 'D2-010', confidence: '중', needs_decision: true, proposal: { file, key: 'w', entry: { ko: '판결 골짜기' }, interim: { cat: 'suppress', conf: 0, ko: null } } };
  equal([{}, { withAsk: true }].map(o => mergeDraft({}, [wrong], o).overrides.w.ko), [null, '판결 골짜기'], '판정 전에는 틀린 밑줄만 뺀다');
}

// ── 후보 목록과 판단 기록의 짜임 ─────────────────────────────────────────────
{
  const here = p => new URL(`../${p}`, import.meta.url), json = p => JSON.parse(readFileSync(here(p), 'utf8'));
  const review = json('review.json'), acts = new Set(['fix', 'alt', 'none', 'ok', 'ask']);
  ok(Object.values(review.places).every(r => acts.has(r.act) && (r.act !== 'fix' || r.ko) && (r.act !== 'ask' || r.why)), '판단마다 까닭과 표기가 있다');
  ok(Object.keys(review.confirmed).every(id => !review.places[id]), '한 장소에 판단이 둘이지 않다');
  const { candidates: C } = json('candidates.json');
  ok(C.filter(c => c.needs_decision && c.type !== '좌표 불확실').every(c => c.proposal.rec), '판정이 필요한 후보마다 권하는 답이 있다');
  equal(new Set(C.map(c => c.id)).size, C.length, '후보 번호가 겹치지 않는다');
  ok(C.every((c, i) => i === 0 || C[i - 1].affected >= c.affected), '영향이 큰 것부터 늘어놓았다');
  ok(C.every(c => ['상', '중', '하'].includes(c.confidence) && c.reason && c.evidence.length), '모든 후보에 확신·까닭·근거 절이 있다');
  ok(C.slice(0, 50).every(c => c.evidence[0].text && (c.proposal.entry || c.proposal.other || c.proposal.change || c.proposal.with)), '상위 50건에 인용과 수정 초안이 있다');
  // 인용은 지금 저장소의 본문과 한 글자도 다르지 않아야 한다
  const chapters = new Map();
  const verse = (ver, osis) => { const [b, c, v] = osis.split('.'), k = `${ver}/books/${b}/${c}`; if (!chapters.has(k)) chapters.set(k, JSON.parse(readFileSync(new URL(`../../../web/data/${k}.json`, import.meta.url), 'utf8')).verses); return chapters.get(k).find(x => x.v === Number(v)).text; };
  const quotes = C.flatMap(c => c.evidence);
  ok(quotes.every(e => verse(e.ver, e.osis) === e.text), `근거 인용 ${quotes.length}건이 본문과 같다`);
  ok(quotes.every(e => [...e.mark, ...e.now].every(([s, t]) => s >= 0 && s < t && t <= e.text.length)), '밑줄 자리가 본문 안에 있다');
  // 판정이 필요한 후보는 "다르게 정한다면" 쪽의 표기가 근거에 표시될 수도 있다
  const words = c => [c.proposal.entry, c.proposal.other].filter(Boolean).flatMap(e => [e.ko, ...(e.alt || [])]);
  const forms = C.filter(c => ['오탐', '경계', '누락'].includes(c.type) && !c.group && c.affected && c.evidence[0].mark.length);
  const off = forms.filter(c => !c.evidence[0].mark.some(([s, t]) => words(c).includes(c.evidence[0].text.slice(s, t))));
  equal(off.map(c => c.id), [], `제안하는 표기가 근거 절에 실제로 있다(${forms.length}건)`);
}

// ── build.py 와의 맞춤 (알림만. 규칙이 바뀌면 점검을 다시 돌리기 전에 rules.mjs 를 맞춘다) ─────
try {
  const py = readFileSync(new URL('../../01-web-prototype/build.py', import.meta.url), 'utf8');
  const list = name => [...(py.match(new RegExp(`^${name} = [\\[(]([\\s\\S]*?)[\\])]`, 'm'))?.[1] || '').matchAll(/"([^"]+)"/g)].map(m => m[1]);
  const same = (a, b) => JSON.stringify([...new Set(a)].sort()) === JSON.stringify([...new Set(b)].sort());
  if (!same(list('JOSA'), JOSA) || !same(list('JOSA_OK'), JOSA_OK) || !same(list('SUFFIX_OK'), SUFFIX_OK))
    console.log('알림: build.py 의 낱말 경계 규칙이 rules.mjs 와 다릅니다. 점검을 다시 돌리기 전에 맞추세요.');
} catch { /* build.py 를 못 읽어도 판정 함수 검사와는 상관없다 */ }

console.log(`Place audit unit: ${checks} PASS`);
