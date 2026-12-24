// 본문 낱말에 표시를 붙이는 공용 도우미. 여러 실험 기능이 같은 절을 다뤄도 서로 겹치지 않게 한다.
// 본문 글자는 바꾸지 않는다: 텍스트 노드를 같은 글자의 요소로 감쌀 뿐이다(개역한글 동일성유지).
// 기존 지명 버튼(button.place)과 먼저 붙은 표시는 건드리지 않고, 겹치는 구간은 건너뛴다.

// 절(p.verse)의 본문 글자를 읽는다. 절 번호(sup.vnum)는 뺀다. 위치는 장 데이터의 v.text 기준과 같다.
// free 는 그 조각이 절 바로 아래의 맨 글자인지(=아직 아무 표시도 없는지)다.
export function verseText(p) {
  const segments = [];
  let text = '';
  const walker = document.createTreeWalker(p, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (node.parentElement?.closest('.vnum')) continue;
    const start = text.length;
    text += node.data;
    segments.push({ node, start, end: text.length, free: node.parentNode === p });
  }
  return { text, segments };
}

// ranges: [{ s, e, … }] (절 본문 글자 기준의 시작·끝 위치). make(range)는 빈 요소를 돌려준다.
// 글자는 이 함수가 넣는다(본문 그대로). 돌려주는 값: { applied: [{ range, el }], skipped: [range] }
export function annotate(p, ranges, make, name = '') {
  const applied = [], skipped = [];
  const sorted = [...ranges].filter(r => Number.isInteger(r.s) && Number.isInteger(r.e) && r.e > r.s)
    .sort((a, b) => a.s - b.s || b.e - a.e);
  let lastEnd = -1;
  for (const range of sorted) {
    if (range.s < lastEnd) { skipped.push(range); continue; }       // 같은 호출 안에서 겹침
    const seg = verseText(p).segments.find(g => g.free && g.start <= range.s && range.e <= g.end);
    if (!seg) { skipped.push(range); continue; }                    // 지명·다른 표시와 겹치거나 경계를 넘는다
    const mid = seg.node.splitText(range.s - seg.start);
    mid.splitText(range.e - range.s);
    const el = make(range);
    if (!el) { p.normalize(); skipped.push(range); continue; }
    const before = mid.data;
    el.textContent = before;
    el.classList.add('lab-mark');
    if (name) el.dataset.labMark = name;
    mid.replaceWith(el);
    applied.push({ range, el });
    lastEnd = range.e;
  }
  return { applied, skipped };
}

// 붙였던 표시를 걷어 내고 맨 글자로 되돌린다. name 을 주면 그 실험 기능의 표시만 걷는다.
export function unannotate(root, name = '') {
  const sel = name ? `.lab-mark[data-lab-mark="${name}"]` : '.lab-mark';
  for (const el of root.querySelectorAll(sel)) {
    const parent = el.parentNode;
    el.replaceWith(document.createTextNode(el.textContent));
    parent.normalize();
  }
}

// 절 본문에서 낱말이 나오는 위치를 모두 찾는다(겹치지 않게, 앞에서부터).
export function findAll(text, word) {
  const out = [];
  if (!word) return out;
  for (let i = text.indexOf(word); i !== -1; i = text.indexOf(word, i + word.length)) out.push({ s: i, e: i + word.length });
  return out;
}
