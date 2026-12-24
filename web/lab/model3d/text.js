// 본문 치수 모형(?lab=model3d)이 본문과 만나는 자리의 계산. DOM 없이 돈다.
// 장을 읽을 때부터 쓰이므로 작게 유지하고, 모형을 그리는 계산은 core.js에 따로 둔다.
// 검사(spikes/15-scripture-3d/verify/lab.unit.mjs)가 이 파일을 그대로 불러 쓴다.

// 'Exod.25.10' → { book: 'Exod', ch: 25, v: 10 }. 형식이 다르면 null.
export function parseRef(ref) {
  const m = /^([1-3]?[A-Za-z]+)\.(\d+)\.(\d+)$/.exec(String(ref || ''));
  return m ? { book: m[1], ch: +m[2], v: +m[3] } : null;
}

// 근거 하나(said)가 절 본문의 어디에 있는지 찾는다.
//   phrase: 절에 그대로 나오는 구절(치수의 이름까지 포함. 예: "장이 이 규빗 반")
//   num   : 그 안의 수치 표현(예: "이 규빗 반"). 없으면 phrase 전체가 수치다.
// phrase는 절 안에 꼭 한 번만 나와야 한다(두 번 나오면 어느 쪽인지 알 수 없으므로 null).
// 돌려주는 값: { s, e, ns, ne } — s·e는 phrase, ns·ne는 num의 자리(절 본문 글자 기준).
export function locate(text, said) {
  const phrase = said?.phrase;
  if (!text || !phrase) return null;
  const s = text.indexOf(phrase);
  if (s < 0 || text.indexOf(phrase, s + 1) !== -1) return null;
  const num = said.num || phrase;
  const at = phrase.lastIndexOf(num);
  if (at < 0) return null;
  return { s, e: s + phrase.length, ns: s + at, ne: s + at + num.length };
}

// 모형의 항목을 묶음(members)까지 풀어서 돌려준다.
export function itemOf(model, id) {
  return (model?.items || []).find(it => it.id === id) || null;
}

// 항목의 근거(said)를 한 줄로 편다: 치수(dims), 개수(counts), 이름·자리(refs, place.said).
// kind: 'dim' | 'count' | 'ref' | 'place'. index는 dims·counts 안에서의 순서다.
export function saidOf(item) {
  const out = [];
  (item.dims || []).forEach((d, index) => (d.said || []).forEach(said => out.push({ kind: 'dim', index, said })));
  (item.counts || []).forEach((c, index) => (c.said || []).forEach(said => out.push({ kind: 'count', index, said })));
  (item.refs || []).forEach(said => out.push({ kind: 'ref', index: -1, said }));
  (item.place?.said || []).forEach(said => out.push({ kind: 'place', index: -1, said }));
  return out;
}

// 이 장(book, ch)의 본문에서 누를 수 있게 할 자리. 치수는 기본으로 넣고, 개수는 mark: true일 때만 넣는다.
// 같은 절·같은 구절을 여러 항목이 근거로 삼으면 파일에서 먼저 나온 항목이 그 자리를 갖는다.
// 돌려주는 값: [{ v, said, item, dim }] (dim은 치수의 순서, 개수면 -1)
export function anchorsFor(model, book, ch) {
  const out = [], seen = new Set();
  for (const item of model?.items || []) {
    for (const { kind, index, said } of saidOf(item)) {
      if (kind !== 'dim' && kind !== 'count') continue;
      if (!(said.mark === true || typeof said.mark === 'string' || (kind === 'dim' && said.mark !== false))) continue;
      const ref = parseRef(said.ref);
      if (!ref || ref.book !== book || ref.ch !== ch) continue;
      const key = `${ref.v}|${said.phrase}|${said.num || ''}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ v: ref.v, said, item: item.id, dim: kind === 'dim' ? index : -1 });
    }
  }
  return out;
}

// 본문에 표시를 붙일 구간. 치수는 수치 표현(num)만 감싼다.
// 개수는 mark에 적은 낱말(예: "널판 스물")을 감싸고, mark가 true뿐이면 구절 전체를 감싼다.
export function markRange(text, anchor) {
  const at = locate(text, anchor.said);
  if (!at) return null;
  const word = typeof anchor.said.mark === 'string' ? anchor.said.mark : null;
  if (word) {
    const i = anchor.said.phrase.lastIndexOf(word);
    return i < 0 ? null : { s: at.s + i, e: at.s + i + word.length };
  }
  return anchor.dim >= 0 ? { s: at.ns, e: at.ne } : { s: at.s, e: at.e };
}

// 이 장에서 진입점을 보여 줄 모형들(index.json의 models 가운데).
export function modelsFor(index, book, ch) {
  const key = `${book}.${ch}`;
  return (index?.models || []).filter(m => (m.chapters || []).includes(key));
}
