// 근거가 확인된 후보를 표시 데이터로 바꾼다: 수와 단위를 아우르는 구간, 단위 이름, 수량, 덧붙이는 말.
import { parseKoNumber, readQuantity } from './numbers.mjs';

// { ref, form, s, e, t, unit, qty, note } — t 는 본문에서 잘라 낸 글자 그대로다.
export function toMark(cand, verse) {
  const { form, ref, n } = cand;
  const fix = form.fixed?.[ref]?.[n] || {};
  let { s, e } = cand, qty = null;
  if (form.hour) qty = parseKoNumber(cand.word.replace(/밤|제|시|\s/g, ''));
  else if (!form.whole && !form.bare?.includes(ref)) ({ s, e, qty } = readQuantity(verse.text, s, e, { after: form.after }));
  if ('qty' in fix) qty = fix.qty;
  return { ref, form: form.id, s, e, t: verse.text.slice(s, e), unit: fix.unit || form.unitIn?.[verse.book] || form.unit, qty, note: fix.note || null };
}

// 표시할 것만 모아 절마다 앞에서부터 늘어놓는다. 지명 구간(mentions)이나 앞선 표시와 겹치면 빼고 clash 에 남긴다.
export function toMarks(cands, version) {
  const marks = [], clash = [];
  const perVerse = new Map();
  for (const c of cands) if (c.ok) (perVerse.get(c.ref) || perVerse.set(c.ref, []).get(c.ref)).push(c);
  for (const [ref, verse] of version) {
    const list = (perVerse.get(ref) || []).map(c => toMark(c, verse)).sort((a, b) => a.s - b.s);
    let end = 0;
    for (const m of list) {
      if (m.s < end || verse.mentions.some(x => m.s < x.e && x.s < m.e)) { clash.push(m); continue; }
      marks.push(m); end = m.e;
    }
  }
  return { marks, clash };
}
