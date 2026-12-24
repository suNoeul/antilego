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

// ── build.py 와의 맞춤 (알림만. 규칙이 바뀌면 점검을 다시 돌리기 전에 rules.mjs 를 맞춘다) ─────
try {
  const py = readFileSync(new URL('../../01-web-prototype/build.py', import.meta.url), 'utf8');
  const list = name => [...(py.match(new RegExp(`^${name} = [\\[(]([\\s\\S]*?)[\\])]`, 'm'))?.[1] || '').matchAll(/"([^"]+)"/g)].map(m => m[1]);
  const same = (a, b) => JSON.stringify([...new Set(a)].sort()) === JSON.stringify([...new Set(b)].sort());
  if (!same(list('JOSA'), JOSA) || !same(list('JOSA_OK'), JOSA_OK) || !same(list('SUFFIX_OK'), SUFFIX_OK))
    console.log('알림: build.py 의 낱말 경계 규칙이 rules.mjs 와 다릅니다. 점검을 다시 돌리기 전에 맞추세요.');
} catch { /* build.py 를 못 읽어도 판정 함수 검사와는 상관없다 */ }

console.log(`Place audit unit: ${checks} PASS`);
