// 거꾸로 확인: 원문에 단위 낱말이 있는 절(KJV의 Strong 번호)마다 개역한글에 표시가 있는지 센다.
// 표시가 없거나 원문보다 적은 절은 모두 dict/excluded.mjs 에 이유가 있어야 한다. 이유 없는 절이 남으면 실패한다.
//   node spikes/18-units/audit/reverse.mjs [-v]
import { loadAll, findCandidates } from '../build/survey.mjs';
import { NOT_MARKED } from '../dict/excluded.mjs';

// [이름, Strong 번호, KJV 낱말(단위로 쓰인 뜻만 고른다), 그 단위를 옮긴 꼴(dict/forms.mjs 의 id)]
const GROUPS = [
  ['규빗', ['H0520', 'H0521', 'H1574', 'G4083'], /cubit/i, ['규빗', '여섯 규빗 한 뼘', '척', '오십척(겔 45:2)', '자', '간']],
  ['뼘', ['H2239'], /span/i, ['뼘', '여섯 규빗 한 뼘']],
  ['손바닥 넓이', ['H2947', 'H2948'], /breadth/i, ['손바닥 넓이']],
  ['손가락', ['H0676'], /^fingers$/i, ['사지놓이'], ['Jer.52.21']],
  ['장대(잣대)', ['H7070'], /reed/i, ['장대'], ref => /^Ezek\.4/.test(ref)],
  ['길(오르귀아)', ['G3712'], /fathom/i, ['길']],
  ['스타디온', ['G4712'], /furlong/i, ['스다디온', '리']],
  ['밀리온', ['G3400'], /mile/i, ['리']],
  ['키브라', ['H3530'], /./, []],
  ['체메드(넓이)', ['H6776'], /acre/i, ['반일경', '열흘갈이']],
  ['세겔', ['H8255', 'G4715', 'G1323'], /./, ['세겔', '성소의 세겔']],
  ['베가', ['H1235'], /./, ['베가', '세겔']],
  ['게라', ['H1626'], /./, ['게라']],
  ['마네', ['H4488'], /./, ['마네']],
  ['달란트', ['H3603', 'H3604', 'G5007', 'G5006'], /talent/i, ['달란트']],
  ['케시타', ['H7192'], /./, []],
  ['다릭', ['H0150', 'H1871'], /./, ['다릭']],
  ['에바', ['H0374'], /./, ['에바']],
  ['이사론(십분의 일 에바)', ['H6241'], /./, ['에바']],
  ['스아', ['H5429'], /./, ['스아']],
  ['오멜', ['H6016'], /omer/i, ['오멜']],
  ['호멜', ['H2563', 'H3963'], /homer/i, ['호멜']],
  ['고르', ['H3734', 'G2884'], /./, ['고르', '석']],
  ['밧', ['H1324', 'H1325', 'G0943'], /./, ['밧', '말']],
  ['힌', ['H1969'], /./, ['힌']],
  ['록', ['H3849'], /./, ['록']],
  ['갑', ['H6894'], /./, ['갑']],
  ['샬리쉬(들이)', ['H7991'], /measure/i, []],
  ['리트라', ['G3046'], /./, ['근']],
  ['드라크마', ['G1406'], /./, ['드라크마']],
  ['데나리온', ['G1220'], /./, ['데나리온']],
  ['므나', ['G3414'], /./, ['므나']],
  ['렙톤', ['G3016'], /./, ['렙돈', '호리']],
  ['코드란테스', ['G2835'], /./, ['고드란트', '호리']],
  ['아사리온', ['G0787'], /./, ['앗사리온']],
  ['사톤', ['G4568'], /./, ['말']],
  ['메트레테스', ['G3355'], /./, ['통']],
  ['코이닉스', ['G5518'], /./, ['되']],
  ['모디오스', ['G3426'], /./, ['말 아래']],
  ['크세스테스', ['G3582'], /./, []],
  ['경(밤의 파수)', ['H0821', 'G5438'], /watch/i, ['경']],
  ['시(호라)', ['G5610'], /hour/i, ['제 N시', '낮이 열 두시', 'N시 동안'],
    // 수가 붙은 시각과 길이만 본다("그 시", "때가 이르매"는 단위가 아니다)
    (ref, text) => /\b(?:third|sixth|seventh|ninth|tenth|eleventh|one|two|twelve|half an)\s+hours?\b/i.test(text)],
  ['반 시간', ['G2256'], /./, ['N시 동안']],
];

export function reverseCheck(all, cands = findCandidates(all)) {
  const marks = new Map();                                  // "꼴|절" → 표시 수
  for (const c of cands) if (c.ok) { const k = `${c.form.id}|${c.ref}`; marks.set(k, (marks.get(k) || 0) + 1); }
  return GROUPS.map(([name, strong, word, forms, where]) => {
    const g = { name, words: 0, verses: 0, less: [] };
    for (const [ref, v] of all.kjv) {
      if (Array.isArray(where) && !where.includes(ref)) continue;
      if (typeof where === 'function' && !where(ref, v.text)) continue;
      const n = v.words.filter(w => strong.includes(w.strong) && word.test(w.word)).length;
      if (!n) continue;
      g.words += n; g.verses++;
      const m = forms.reduce((a, f) => a + (marks.get(`${f}|${ref}`) || 0), 0);
      if (m < n) g.less.push({ ref, need: n, have: m, reason: NOT_MARKED[ref] || '' });
    }
    return g;
  });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const all = loadAll();
  let open = 0;
  for (const g of reverseCheck(all)) {
    const bad = g.less.filter(x => !x.reason);
    open += bad.length;
    console.log(`${g.name}: 원문 ${g.words}번 ${g.verses}절, 표시가 적은 절 ${g.less.length}${bad.length ? `, 이유 없는 절 ${bad.length}` : ''}`);
    for (const x of g.less) if (!x.reason || process.argv.includes('-v')) console.log(`   ${x.ref} 원문 ${x.need} 표시 ${x.have} ${x.reason || '이유 없음'} | ${all.krv.get(x.ref)?.text.slice(0, 160)}`);
  }
  console.log(open ? `이유 없는 절 ${open}` : '모든 절에 표시나 이유가 있다');
  process.exit(open ? 1 : 0);
}
