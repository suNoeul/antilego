// 단위 각주 검사(브라우저 없이, 원본 data/raw/ 없이). CI에서도 돈다.
//   1) 수 읽기  2) 단위 앞뒤의 수량 찾기  3) 낱말 꼴과 오탐  4) 범위 표기
import assert from 'node:assert/strict';
import { parseSino, parseNative, readQuantity } from '../build/numbers.mjs';
import { findNumbersEn, numberSet } from '../build/numbers-en.mjs';
import { findForms } from '../build/survey.mjs';
import { loadVersion } from '../build/bible.mjs';
import { FORMS } from '../dict/forms.mjs';
import { NOT_MARKED, QTY_REVIEWED } from '../dict/excluded.mjs';
import { readFileSync } from 'node:fs';
import { dictJson } from '../build/build.mjs';
import { metricValues } from '../audit/metric.mjs';
import { readQuantityEn } from '../build/numbers-en.mjs';
import { UNITS, NOTES } from '../dict/units.mjs';
import { fmtRange, rangeOf, fmtQty, fmtNum, fmtWage, hourToClock, josa, describe } from '../../../web/lab/units/core.js';

let checks = 0;
const equal = (actual, expected, label) => { assert.deepEqual(actual, expected, label); checks++; };
const krv = loadVersion('krv');
const textOf = ref => krv.get(ref).text;

// ── 1) 한글 수 읽기 ──
for (const [src, n] of [['삼백', 300], ['일백 사십 사', 144], ['일만 이천', 12000], ['십 오', 15], ['이십오', 25], ['육백 륙십 륙', 666],
  ['일천 칠백 칠십 오', 1775], ['십만', 100000], ['일백만', 1000000], ['일만 육천 칠백 오십', 16750], ['만', 10000], ['오', 5],
  ['이 삼', null], ['십 백', null], ['만 만', null], ['삼백 사람', null], ['', null]]) equal(parseSino(src), n, `한자어 수 ${src}`);
for (const [src, n] of [['한', 1], ['두', 2], ['세', 3], ['서', 3], ['네', 4], ['여섯', 6], ['아홉', 9], ['열', 10], ['열 두', 12], ['열다섯', 15],
  ['스무', 20], ['스물 네', 24], ['마흔', 40], ['또한', null], ['한두', null]]) equal(parseNative(src), n, `우리말 수 ${src}`);

// ── 2) 본문에서 수량 찾기: [절, 단위 낱말, 표시할 글자, 수량] ──
for (const [ref, word, t, qty, opts] of [
  ['Gen.6.15', '규빗', '삼백 규빗', 300], ['Exod.25.10', '규빗', '이 규빗 반', 2.5], ['Exod.25.10', '규빗', '일 규빗 반', 1.5],
  ['1Kgs.7.31', '규빗', '한 규빗', 1], ['Rev.21.17', '규빗', '일백 사십 사 규빗', 144],
  ['1Sam.17.4', '뼘', '한 뼘', 1], ['Exod.28.16', '뼘', '한뼘', 1], ['Ezek.40.13', '척', '이십 오척', 25], ['Ezek.43.17', '척', '반척', 0.5],
  ['Matt.18.24', '달란트', '일만 달란트', 10000], ['1Kgs.10.14', '달란트', '육백 륙십 륙 금 달란트', 666], ['1Chr.22.14', '달란트', '일백만 달란트', 1000000],
  ['Gen.24.22', '세겔중', '반 세겔중', 0.5], ['1Sam.9.8', '세겔', '한 세겔의 사분 일', 0.25], ['Neh.10.32', '세겔', '세겔의 삼분 일', 1 / 3], ['2Chr.3.9', '세겔', '오십 금 세겔', 50],
  ['Exod.29.40', '에바', '에바 십분 일', 0.1], ['Num.28.20', '에바', '에바 십분지 삼', 0.3], ['Exod.16.36', '에바', '에바 십분의 일', 0.1],
  ['Num.28.14', '힌', '반 힌', 0.5], ['Ezek.46.14', '힌', '힌 삼분지 일', 1 / 3], ['Hos.3.2', '호멜', '한 호멜 반', 1.5],
  ['2Kgs.6.25', '갑', '사분 일 갑', 0.25], ['Matt.13.33', '말', '서말', 3], ['John.2.6', '통', '두 세 통', [2, 3]], ['Rev.6.6', '되', '한되', 1], ['Rev.6.6', '되', '석되', 3],
  ['Matt.20.2', '데나리온', '한 데나리온', 1, { after: true }], ['Luke.10.35', '데나리온', '데나리온 둘', 2, { after: true }],
  ['1Chr.29.7', '다릭', '다릭 일만', 10000, { after: true }], ['Luke.12.6', '앗사리온', '앗사리온 둘', 2, { after: true }],
]) {
  const text = textOf(ref), at = text.indexOf(t), s = at + t.indexOf(word);
  assert.ok(at >= 0, `${ref}에 "${t}"이(가) 있다`);
  const q = readQuantity(text, s, s + word.length, opts);
  equal([text.slice(q.s, q.e), q.qty], [t, qty], `${ref} ${t}`);
}
// 수가 아닌 글자를 수로 읽지 않는다
for (const [text, word, t, qty] of [['한 규빗 반드시', '규빗', '한 규빗', 1], ['규빗 반이요', '규빗', '규빗', null], ['또한 규빗', '규빗', '규빗', null],
  ['몇 세겔 은에', '세겔', '세겔', null], ['공평한 에바와', '에바', '에바', null], ['한 에바 십분지 삼이요', '에바', '한 에바 십분지 삼', 0.3]]) {
  const s = text.indexOf(word), q = readQuantity(text, s, s + word.length);
  equal([text.slice(q.s, q.e), q.qty], [t, qty], text);
}

// ── 3) 영어 수 읽기(대조용) ──
for (const [src, values] of [['five and twenty cubits', [25]], ['an hundred and forty and four cubits', [144]], ['a thousand thousand talents', [1000000]],
  ['a thousand seven hundred and threescore and fifteen shekels', [1775]], ['1,775 shekels', [1775]], ['two-tenths of an ephah', [0.2]], ['the third part of an hin', [1 / 3]],
  ['half a shekel', [0.5]], ['about the third hour', [3]], ['two cubits, and three', [2, 3]], ['twenty-nine talents', [29]]])
  equal(findNumbersEn(src).map(x => x.value), values, `영어 수 ${src}`);
equal(numberSet('two cubits and a half shall be the length').has(2.5), true, '단위를 건너 이어지는 반');

// ── 4) 낱말 꼴: 이름이나 다른 낱말 속의 글자를 찾지 않는다 ──
const found = findForms(krv);
const hits = (id, ref) => found.filter(x => x.form.id === id && x.ref === ref).length;
equal(new Set(FORMS.map(f => f.id)).size, FORMS.length, '꼴 이름이 겹치지 않는다');
for (const [id, ref, word] of [['밧', '2Sam.11.3', '밧세바'], ['밧', '1Kgs.15.24', '여호사밧'], ['록', 'Luke.4.17', '기록'], ['힌', 'Gen.40.3', '갇힌'], ['힌', 'Josh.15.8', '힌놈'],
  ['말', 'Matt.7.24', '이 말을'], ['말', 'Rev.6.2', '흰 말이'], ['길', 'Matt.7.14', '길이 협착'], ['근', 'John.14.1', '근심'], ['되', 'Isa.40.12', '되에 담아'], ['자', 'John.3.16', '믿는 자마다'],
  ['석', 'Exod.28.17', '홍보석'], ['경', 'Matt.22.29', '성경'], ['간', 'Matt.20.12', '한 시간'], ['통', 'Matt.5.4', '애통'], ['므나', '2Kgs.15.14', '므나헴'], ['고르', 'Mark.7.11', '고르반'],
  ['척', 'Ezek.42.15', '척량하는데'], ['척', 'Ezek.40.10', '한 척수'], ['장대', 'Ezek.40.3', '척량하는 장대'], ['오멜', 'Gen.14.1', '그돌라오멜'], ['갑', '1Sam.17.5', '어린갑'], ['리', 'Matt.5.39', '돌려'],
  ['제 N시', 'Matt.8.13', '그 시로'], ['제 N시', 'Matt.20.12', '한 시간만']]) {
  equal(textOf(ref).includes(word), true, `${ref}에 "${word}"이(가) 있다`);
  equal(hits(id, ref), 0, `${ref}의 "${word}"을(를) ${id}(으)로 보지 않는다`);
}
// 이름과 글자가 같은 꼴은 후보로는 나오지만 원어 근거로 걸러야 하는 것들이다. strict 이거나 영어 근거를 요구한다.
for (const [id, ref] of [['에바', 'Gen.25.4'], ['게라', 'Gen.46.21'], ['베가', '2Kgs.15.25'], ['세겔', '1Chr.8.31'], ['척', 'Ezek.48.35']]) {
  equal(hits(id, ref) > 0, true, `${ref}의 "${id}"는 후보에 든다`);
  const f = FORMS.find(x => x.id === id);
  equal(!!(f.strict || f.kjv), true, `${id}는 원어 근거가 있어야 표시한다`);
}
// 한 절만 보는 규칙(only·fixed·allow·bare·except)이 가리키는 절과 순서가 본문과 맞는다
for (const f of FORMS) {
  for (const ref of f.only || []) equal(hits(f.id, ref) > 0, true, `${f.id} only ${ref}`);
  for (const [ref, list] of Object.entries(f.fixed || {})) equal(hits(f.id, ref), list.length, `${f.id} fixed ${ref} 개수`);
  for (const ref of [...Object.keys(f.allow || {}), ...(f.bare || []), ...(f.except || [])]) equal(hits(f.id, ref) > 0, true, `${f.id} ${ref}`);
}
for (const ref of Object.keys(NOT_MARKED)) equal(krv.has(ref), true, `표시하지 않는 절 ${ref}`);
for (const key of Object.keys(QTY_REVIEWED)) { const [ref, t] = key.split('|'); equal(textOf(ref).includes(t), true, `수를 확인한 절 ${key}`); }

// ── 5) 범위 계산과 표기 ──
const cubit = { lo: 0.447, hi: 0.523 };
equal(rangeOf(cubit, 2), [0.894, 1.046], '두 규빗');
equal(rangeOf({ lo: 39, hi: 41 }, [2, 3]), [78, 123], '두 세 통');
equal([rangeOf(cubit, 0), rangeOf(cubit, [3, 2]), rangeOf({}, 1), rangeOf(null, 1)], [null, null, null, null], '셈할 수 없으면 null');
for (const [lo, hi, base, text, digits] of [[0.447, 0.523, 'm', '약 45~52cm'], [134.1, 156.9, 'm', '약 130~160m'], [185, 185, 'm', '약 185m', 3], [2220000, 2220000, 'm', '약 2,200km'],
  [10.4, 14.5, 'g', '약 10~15g'], [31.1e6, 43.6e6, 'g', '약 31~44t'], [440000, 800000, 'L', '약 44만~80만L'], [22000, 40000, 'L', '약 2만 2천~4만L'], [0.31, 0.56, 'L', '약 310~560mL'],
  [0.91, 1.1, 'L', '약 0.91~1.1L'], [4047, 4047, 'm2', '약 4,000㎡'], [0, 1, 'm', ''], [2, 1, 'm', ''], [1, 2, 'x', '']]) equal(fmtRange(lo, hi, base, digits), text, `범위 ${lo}~${hi}${base}`);
for (const [q, text] of [[1, '한'], [2, '두'], [60, '60'], [12000, '1만 2천'], [2.5, '2.5'], [0.1, '10분의 1'], [0.333333, '3분의 1'], [0.3, '10분의 3'], [[25, 30], '25~30'], [null, '']]) equal(fmtQty(q), text, `수량 ${q}`);
for (const [n, text] of [[44000, '4만 4천'], [200000, '20만'], [1600, '1,600'], [0.52, '0.52'], [45, '45']]) equal(fmtNum(n), text, `수 ${n}`);
for (const [unit, q, text] of [['denarius', 1, '품꾼의 하루 품삯'], ['denarius', 300, '품꾼의 300일 품삯'], ['mna', 10, '품꾼의 1,000일 품삯쯤'], ['talentMoney', 10000, '품꾼의 20만 년 품삯쯤'],
  ['lepton', 2, '품꾼 하루 품삯의 64분의 1에서 40분의 1'], ['stater', null, '품꾼의 나흘 품삯쯤']]) equal(fmtWage(UNITS[unit], q), text, `품삯 ${unit} ${q}`);
equal([josa('규빗', '은', '는'), josa('에바', '은', '는'), josa('BSB', '은', '는')], ['규빗은', '에바는', 'BSB는'], '조사');
for (const [n, night, text] of [[3, false, '오전 9시쯤'], [6, false, '낮 12시쯤'], [9, false, '오후 3시쯤'], [11, false, '오후 5시쯤'], [3, true, '밤 9시쯤'], [6, true, '자정쯤'], [0, false, ''], [13, false, '']])
  equal(hourToClock(n, night), text, `제 ${n}시`);

// ── 6) 배포 데이터: 모든 표시가 본문 글자와 같고, 지명이나 다른 표시와 겹치지 않는다 ──
const json = f => JSON.parse(readFileSync(new URL(`../../../web/data/lab/units/${f}`, import.meta.url), 'utf8'));
const dict = json('dict.json');
equal(dict, JSON.parse(JSON.stringify(dictJson())), 'dict.json이 dict/units.mjs와 같다');
const marks = json('krv.json'), used = new Map(), notesUsed = new Set(), totals = {};
equal(dict.versions, ['krv', 'kjv', 'bsb'], '표시 데이터가 있는 역본');
for (const ver of dict.versions) {
  const text = ver === 'krv' ? krv : loadVersion(ver); totals[ver] = 0;
  for (const [key, rows] of Object.entries(json(`${ver}.json`))) {
    let last = [0, 0];
    for (const [v, s, t, unit, qty, note] of rows) {
      const ref = `${ver} ${key}.${v}`, verse = text.get(`${key}.${v}`);
      assert.equal(verse?.text.slice(s, s + t.length), t, `${ref} 표시 글자`);
      assert.ok(!verse.mentions.some(m => s < m.e && m.s < s + t.length), `${ref} 지명과 겹침`);
      assert.ok(v > last[0] || (v === last[0] && s >= last[1]), `${ref} 표시 순서와 겹침`);
      assert.ok(dict.units[unit], `${ref} 단위 ${unit}`);
      assert.ok(qty == null || (Array.isArray(qty) ? qty[0] > 0 && qty[1] > qty[0] : qty > 0), `${ref} 수량`);
      const d = describe({ t, unit, qty, note }, dict);
      assert.ok(d.text && d.src.length && !/undefined|NaN|null/.test(JSON.stringify(d)), `${ref} 풀이 문장`);
      if (dict.units[unit].kind !== 'word') assert.ok(d.value, `${ref} 셈한 값`);
      if (ver !== 'krv') assert.ok(!/우리 전통|우리의|옮긴 말/.test(d.text), `${ref} 우리말 표현에만 맞는 설명이 섞임`);
      if (note) { assert.ok(dict.notes[note], `${ref} 덧붙이는 말`); notesUsed.add(note); }
      used.set(unit, (used.get(unit) || 0) + 1); last = [v, s + t.length]; totals[ver]++;
    }
  }
}
checks += totals.krv + totals.kjv + totals.bsb;
equal(Object.keys(dict.units).filter(u => !used.has(u)), [], '쓰이지 않는 단위가 없다');
equal(Object.keys(NOTES).filter(n => !notesUsed.has(n)), [], '쓰이지 않는 덧붙이는 말이 없다');
// 이름과 글자가 같은 곳, 모호해서 뺀 곳에는 표시가 없다
const inVerse = ref => { const [b, c, v] = ref.split('.'); return (marks[`${b}.${c}`] || []).filter(r => r[0] === Number(v)); };
for (const ref of ['Gen.25.4', 'Gen.46.21', '1Chr.1.33', '1Chr.2.46', '1Chr.8.31', '2Kgs.15.25', 'Isa.7.1', 'Isa.60.6', 'Judg.3.16', 'Ezek.42.16', 'Ezek.42.20', 'Ezek.45.1', 'Ezek.48.8', 'Ezek.48.35', 'Deut.25.14', 'Prov.20.10', 'Gen.33.19', 'Rev.17.12'])
  equal(inVerse(ref), [], `${ref} 표시 없음`);
equal(inVerse('Ezek.45.2').map(r => r[2]), ['오십척'], '겔 45:2는 히브리어에 규빗이 있는 곳만');

// ── 7) 풀이 문장: [절, 몇 번째, 본문의 말, 셈한 값, 풀이에 들어가야 하는 말] ──
for (const [ref, n, head, value, part] of [
  ['Gen.6.15', 0, '삼백 규빗', '약 130~160m', '한 규빗은 약 45~52cm입니다.'], ['Exod.25.10', 2, '일 규빗 반', '약 67~78cm', '팔꿈치에서'],
  ['Exod.38.25', 1, '일백 달란트', '약 3.1~4.4t', '삼천 세겔입니다(출 38:25-26)'], ['1Sam.17.4', 0, '여섯 규빗 한 뼘', '약 2.9~3.4m', '사해사본'],
  ['1Sam.17.5', 0, '오천 세겔', '약 52~73kg', '무게 단위'], ['Ezek.40.5', 1, '육척', '약 3.1~3.2m', '긴 규빗은 약 52~53cm입니다.'],
  ['Matt.18.24', 0, '일만 달란트', '품꾼의 20만 년 품삯쯤', '육천 데나리온'], ['Matt.18.28', 0, '백 데나리온', '품꾼의 100일 품삯', '마 20:2'],
  ['Matt.20.3', 0, '제 삼시', '오전 9시쯤', '해 뜰 때부터'], ['Matt.20.6', 0, '제 십일시', '오후 5시쯤', '열둘로'], ['Matt.14.25', 0, '밤 사경', '새벽 3시쯤부터 6시쯤까지', '우리 전통의 사경'],
  ['John.11.9', 0, '열 두시', '열두 시간', '낮의 길이'], ['John.11.18', 0, '오리', '약 2.8km', '원문은 15 스다디온입니다.'], ['Matt.5.41', 0, '오리', '약 1.48km', '원문은 한 밀리온입니다.'],
  ['Luke.24.13', 0, '이십 오리', '약 11km', '원문은 60 스다디온입니다.'], ['John.21.8', 0, '오십 간', '약 89~100m', '원문은 200 규빗입니다.'], ['John.19.14', 0, '제 육시', '낮 12시쯤', '견해도 있습니다'],
  ['Acts.27.28', 0, '이십 길', '약 37m', '두 팔을 벌린'], ['Luke.16.7', 0, '백 석', '약 2만 2천~4만L', '석은 고르를 옮긴 말입니다.'],
  ['Rev.21.16', 0, '일만 이천 스다디온', '약 2,200km', '약 185m입니다.'], ['Rev.21.17', 0, '일백 사십 사 규빗', '약 64~75m', '팔꿈치에서'], ['Rev.16.21', 0, '한 달란트', '약 31~44kg', '무게 단위'],
]) {
  const [, , t, unit, qty, note] = inVerse(ref)[n] || [];
  const d = describe({ t, unit, qty, note }, dict);
  equal([d?.head, d?.value, d?.text.includes(part)], [head, value, true], `${ref} ${head} 풀이: ${d?.value} / ${d?.text}`);
}
// 영어 본문: 수 읽기와 풀이 문장. 이름과 글자가 같은 곳에는 표시가 없다
for (const [text, word, t, qty] of [
  ['two cubits and a half was the length', 'cubits', 'two cubits and a half', 2.5], ['two and a half cubits long', 'cubits', 'two and a half cubits', 2.5], ['a cubit and an half the breadth', 'cubit', 'a cubit and an half', 1.5],
  ['the fourth part of an hin of oil', 'hin', 'the fourth part of an hin', 0.25], ['a quarter hin of oil', 'hin', 'a quarter hin', 0.25], ['half a shekel after', 'shekel', 'half a shekel', 0.5], ['three-tenths of an ephah of', 'ephah', 'three-tenths of an ephah', 0.3],
  ['two or three firkins apiece', 'firkins', 'two or three firkins', [2, 3]], ['about five and twenty or thirty furlongs', 'furlongs', 'five and twenty or thirty furlongs', [25, 30]],
  ['an hundred and forty and four cubits', 'cubits', 'an hundred and forty and four cubits', 144], ['1,775 shekels', 'shekels', '1,775 shekels', 1775], ['six great cubits', 'cubits', 'six great cubits', 6],
  ['the shekel of', 'shekel', 'shekel', null], ['three men with shekels', 'shekels', 'shekels', null], ['ten men, and cubits', 'cubits', 'cubits', null], ['a talent of gold', 'talent', 'a talent', 1],
]) { const at = text.indexOf(word), q = readQuantityEn(text, at, at + word.length); equal([text.slice(q.s, q.e), q.qty], [t, qty], `영어 수 읽기: ${text}`); }
for (const [ver, ref, n, head, name, value, part] of [
  ['kjv', 'Gen.6.15', 0, 'three hundred cubits', '규빗', '약 130~160m', '한 규빗은'], ['bsb', 'Exod.25.10', 0, 'two and a half cubits', '규빗', '약 1.1~1.3m', '팔꿈치에서'],
  ['kjv', 'Matt.18.28', 0, 'an hundred pence', '데나리온', '품꾼의 100일 품삯', '마 20:2'], ['bsb', 'Matt.18.24', 0, 'ten thousand talents', '달란트', '품꾼의 20만 년 품삯쯤', '육천 데나리온'],
  ['kjv', 'Num.28.12', 0, 'three tenth deals', '에바', '약 6.6~12L', '에바의 10분의 1'], ['kjv', 'Acts.27.28', 0, 'twenty fathoms', '오르귀아', '약 37m', '두 팔을 벌린'], ['kjv', 'John.11.18', 0, 'fifteen furlongs', '스다디온', '약 2.8km', '그리스의 거리'],
  ['bsb', 'Rev.21.16', 0, '12,000 stadia', '스다디온', '약 2,200km', '그리스의 거리'], ['kjv', 'Matt.14.25', 0, 'fourth watch', '', '새벽 3시쯤부터 6시쯤까지', '마지막 차례'], ['bsb', 'Matt.20.3', 0, 'third hour', '', '오전 9시쯤', '열둘로'],
]) {
  const [b, c, v] = ref.split('.'), [, , t, unit, qty, note] = (json(`${ver}.json`)[`${b}.${c}`] || []).filter(r => r[0] === Number(v))[n] || [];
  const d = describe({ t, unit, qty, note }, dict);
  equal([d?.head, d?.name, d?.value, d?.text.includes(part)], [head, name, value, true], `${ver} ${ref}: ${d?.head} / ${d?.value} / ${d?.text}`);
}
for (const ver of ['kjv', 'bsb']) for (const ref of ['Gen.25.4', '1Chr.1.33', '1Chr.2.46', 'Isa.60.6', '1Kgs.14.15', 'Judg.3.16', 'Judg.17.2', 'Ezek.42.16', 'Ezek.48.8', 'Exod.15.25', 'Job.37.1', 'Prov.16.11']) {
  const [b, c, v] = ref.split('.');
  equal((json(`${ver}.json`)[`${b}.${c}`] || []).filter(r => r[0] === Number(v)), [], `${ver} ${ref} 표시 없음`);
}
equal(metricValues('(137.2 meters long, 22.9 meters wide), 4.4 million liters, 78.8 to 118.1 liters').map(x => x.x), [137.2, 22.9, 4.4e6, 78.8, 118.1], 'BSB 각주의 미터법 값 읽기');

console.log(`Units unit: ${checks} checks PASS (표시 개역한글 ${totals.krv} · KJV ${totals.kjv} · BSB ${totals.bsb})`);
