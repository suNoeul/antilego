// 단위와 화폐 각주. ?lab=units 로 켠다(Spike 18).
// 본문의 단위 말(삼백 규빗, 한 데나리온, 제 육시 …)을 누르면 그 절 바로 아래에 한두 줄 풀이를 펼친다.
// 표시 위치와 수량은 미리 만들어 둔 데이터(web/data/lab/units/)를 쓰고, 본문을 훑어 찾지 않는다.
// 다른 실험 기능(본문 치수 등)이 먼저 붙였거나 나중에 걷어 간 자리는 그 기능의 것이다. 그래서
//   - 표시 요소를 변수에 들고 있지 않는다. 풀이에 쓸 정보는 요소의 data- 속성에, 펼친 상태는 aria-expanded 에 둔다
//   - 붙이지 못한 단위(annotate 의 skipped)는 오류가 아니며, 다른 방식으로 다시 보여 주지 않는다
const V = '__V__';

export async function init(app, lab) {
  const [{ annotate, unannotate, verseText }, { describe }] = await Promise.all([
    import(`./annotate.js?v=${V}`), import(`./units/core.js?v=${V}`),
  ]);
  lab.css('units.css');
  const root = document.getElementById('verses');
  const live = Object.assign(document.createElement('div'), { className: 'unit-live' });   // 화면 읽기 프로그램에 풀이를 알린다
  live.setAttribute('aria-live', 'polite');
  document.body.append(live);

  const files = new Map();                          // 같은 파일은 한 번만 받는다. 실패하면 다음 장에서 다시 받는다
  const load = f => {
    if (!files.has(f)) files.set(f, app.getJSON(`lab/units/${f}.json`).catch(err => { files.delete(f); throw err; }));
    return files.get(f);
  };
  const seen = window.__labUnits = { chapter: null, applied: 0, skipped: 0 };   // 검사용
  let turn = 0, dict = null;
  const openNote = () => root.querySelector('.unit-note');                      // 펼친 풀이는 하나뿐이다
  const openMark = () => root.querySelector('.unit[aria-expanded="true"]');     // 그사이 걷혔으면 null

  lab.on('chapter', async ({ book, ch, ver }) => {
    const mine = ++turn;
    close(false); unannotate(root, 'units');
    try {
      dict = await load('dict');
      const rows = dict.versions.includes(ver) ? (await load(ver))[`${book}.${ch}`] || [] : [];
      if (mine !== turn) return;                    // 받는 사이에 다른 장으로 넘어갔다
      Object.assign(seen, { chapter: `${ver}:${book}.${ch}`, applied: 0, skipped: 0 });
      const byVerse = new Map();
      for (const [v, s, t, unit, qty, note] of rows) (byVerse.get(v) || byVerse.set(v, []).get(v)).push({ s, e: s + t.length, t, unit, qty, note });
      for (const [v, list] of byVerse) {
        const p = root.querySelector(`.verse[data-v="${v}"]`);
        if (!p) continue;
        const { text } = verseText(p);
        const same = list.filter(r => text.slice(r.s, r.e) === r.t);   // 본문이 바뀌었으면 그 표시는 붙이지 않는다
        const { applied, skipped } = annotate(p, same, r => {
          const el = document.createElement('span');                    // 단추 요소는 줄 끝에서 나뉘지 않아 긴 말 앞에 빈칸이 생긴다
          el.className = 'unit'; el.tabIndex = 0;
          el.setAttribute('role', 'button'); el.setAttribute('aria-expanded', 'false');
          el.dataset.unit = r.unit;
          if (r.qty != null) el.dataset.qty = JSON.stringify(r.qty);
          if (r.note) el.dataset.note = r.note;
          return el;
        }, 'units');
        seen.applied += applied.length; seen.skipped += skipped.length + list.length - same.length;
      }
    } catch (err) { console.warn('[units] 단위 풀이 자료를 불러오지 못했습니다.', err); }
  });

  // 표시 요소에 적어 둔 것만으로 풀이를 만든다. 본문의 말은 요소의 글자 그대로다.
  const infoOf = ({ textContent, dataset }) => ({ t: textContent, unit: dataset.unit, qty: dataset.qty ? JSON.parse(dataset.qty) : null, note: dataset.note || null });

  function close(refocus) {
    const el = openMark();
    openNote()?.remove(); live.textContent = '';
    if (!el) return;
    el.setAttribute('aria-expanded', 'false'); el.removeAttribute('aria-controls');
    if (refocus) el.focus({ preventScroll: true });
  }

  function show(el) {
    const again = el === openMark();
    close(false);
    const d = !again && dict && describe(infoOf(el), dict);
    if (!d) return;
    const line = (cls, ...kids) => { const p = document.createElement('p'); p.className = cls; p.append(...kids.filter(Boolean)); return p; };
    const strong = document.createElement('b'); strong.textContent = d.head;
    const note = document.createElement('div');
    note.className = 'unit-note'; note.id = 'unit-note';
    note.setAttribute('role', 'note'); note.setAttribute('aria-label', `${d.head} 풀이`);
    const x = Object.assign(document.createElement('button'), { type: 'button', className: 'unit-x', textContent: '×' });
    x.setAttribute('aria-label', '풀이 닫기');
    x.addEventListener('click', () => close(true));
    note.append(line('unit-main', strong, d.name && ` ${d.name}`, d.value && ` ${d.name ? '· ' : ''}${d.value}`), line('unit-text', d.text),
      line('unit-src', `${d.varies ? '크기는 자료에 따라 다릅니다. ' : ''}근거: ${d.src.join(', ')}`), x);
    el.closest('.verse').after(note);
    el.setAttribute('aria-expanded', 'true'); el.setAttribute('aria-controls', note.id);
    live.textContent = [d.head, d.name, d.value, d.text].filter(Boolean).join('. ');
    keepInView(el, note);
  }

  // 풀이가 화면 아래, 열린 시트(지도·치수), 떠 있는 단추에 가리면 보일 만큼만 올린다. 누른 말은 화면 밖으로 밀어내지 않는다.
  function keepInView(el, note) {
    const r = note.getBoundingClientRect();
    const covers = [...document.body.children].filter(x => getComputedStyle(x).position === 'fixed').map(x => x.getBoundingClientRect())
      .filter(b => b.height && b.left < r.right && b.right > r.left && b.top > innerHeight / 4).map(b => b.top);
    const over = Math.min(r.bottom + 12 - Math.min(innerHeight, ...covers), el.getBoundingClientRect().top - 60);
    if (over > 0) scrollBy({ top: over, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }

  root.addEventListener('click', e => {
    const el = e.target.closest('.unit');
    if (el && root.contains(el) && getSelection().isCollapsed) show(el);   // 글자를 끌어 고르는 중이면 펼치지 않는다
  });
  root.addEventListener('keydown', e => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.classList?.contains('unit')) { e.preventDefault(); show(e.target); }
    else if (e.key === 'Escape' && openNote()) { e.preventDefault(); e.stopPropagation(); close(true); }   // 지도까지 닫히지 않게 여기서 멈춘다
  });
}
