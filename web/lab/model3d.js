// 본문 치수(?lab=model3d). 본문이 규빗으로 적은 치수를 누르면 그 항목의 치수와 근거 절을 읽던 자리 옆에 연다.
// 여기에는 장을 읽을 때 필요한 것만 둔다: 진입 버튼, 본문 표시, 패널 여닫기.
// 패널의 내용(model3d/view.js)과 계산(model3d/core.js)은 처음 열 때 import()로 불러온다.
import { annotate, verseText } from './annotate.js?v=__V__';
import { anchorsFor, markRange, modelsFor, itemOf } from './model3d/text.js?v=__V__';

const NAME = 'model3d', DATA = 'lab/model3d/', PANEL = 'm3d-panel';

export async function init(app, lab) {
  lab.css('model3d.css');
  const S = { index: null, models: new Map(), here: [], at: null, token: 0, view: null, loading: null,
    open: null, opener: null, mapWasOpen: false, deep: new URLSearchParams(location.search).get('m3d') };
  // 모형 목록은 기다리지 않고 받는다(첫 장을 그리는 일을 막지 않는다).
  const ready = app.getJSON(DATA + 'index.json').then(d => { S.index = d; }, () => { S.index = { models: [] }; });
  const loadModel = id => {
    if (!S.models.has(id)) {
      const entry = S.index.models.find(m => m.id === id);
      S.models.set(id, entry ? app.getJSON(DATA + entry.file).catch(() => { S.models.delete(id); return null; }) : Promise.resolve(null));
    }
    return S.models.get(id);
  };

  // --- 패널(껍데기만 여기서 만들고 내용은 view.js가 채운다) ---
  let shell = null;
  function ensureShell() {
    if (shell) return shell;
    shell = document.createElement('aside');
    shell.id = PANEL; shell.className = 'm3d-panel';
    shell.setAttribute('aria-label', '본문 치수');
    shell.setAttribute('aria-hidden', 'true');
    const wait = document.createElement('p');
    wait.className = 'm3d-wait'; wait.setAttribute('role', 'status'); wait.textContent = '불러오는 중…';
    shell.append(wait);
    document.body.append(shell);
    return shell;
  }
  const loadView = () => S.loading || (S.loading = import(lab.url('model3d/view.js'))
    .then(mod => (S.view = mod.createView({ app, shell: ensureShell(), onClose: () => closePanel(), onSelect })))
    .catch(err => { S.loading = null; throw err; }));
  function onSelect(item, dim) {
    if (!S.open) return;
    S.open.item = item; S.open.dim = dim;
    syncMarks();
  }

  function syncMarks() {
    const o = S.open;
    for (const b of document.querySelectorAll('.m3d-mark, .m3d-vmark')) {
      const on = !!o && b.dataset.m3dModel === o.model && b.dataset.m3dItem === o.item;
      b.setAttribute('aria-pressed', String(on));
      b.classList.toggle('is-dim', on && o.dim >= 0 && Number(b.dataset.m3dDim ?? -1) === o.dim);
    }
    for (const b of document.querySelectorAll('.m3d-entry')) b.setAttribute('aria-expanded', String(!!o && b.dataset.m3dModel === o.model));
  }

  // 패널이 열리면서 본문이 밀리거나 가려져도, 방금 누른 자리가 그대로 보이게 한다.
  function keepInView(el, before) {
    if (!el?.isConnected) return;
    const moved = el.getBoundingClientRect().top - before;
    if (Math.abs(moved) > 1) window.scrollBy(0, moved);
    const sheet = matchMedia('(max-width: 899px)').matches ? shell.offsetHeight : 0;
    const bar = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--topbar-h')) || 48;
    const r = el.getBoundingClientRect();
    if (r.bottom > innerHeight - sheet - 12 || r.top < bar + 4) el.scrollIntoView({ block: 'center' });
  }

  async function openPanel(modelId, itemId, dim, opener, viaKeyboard) {
    ensureShell();
    const before = opener?.isConnected ? opener.getBoundingClientRect().top : 0;
    if (!S.open) {
      // 지도 패널과 같은 자리를 쓰므로 함께 열지 않는다. 닫을 때 지도를 되돌린다.
      S.mapWasOpen = !!app.state.open;
      if (S.mapWasOpen) app.setPanel(false, false);
      document.body.classList.add('m3d-open');
      document.documentElement.classList.add('m3d-open');
      shell.setAttribute('aria-hidden', 'false');
    }
    if (opener) S.opener = opener;
    S.open = { model: modelId, item: itemId, dim };
    syncMarks();
    keepInView(opener, before);
    try {
      const [view, model] = await Promise.all([loadView(), ready.then(() => loadModel(modelId))]);
      if (!S.open || S.open.model !== modelId) return;          // 그 사이에 닫았거나 다른 것을 열었다
      if (!model) throw new Error('model');
      view.show(model, S.open.item, { dim: S.open.dim, focus: viaKeyboard });
    } catch (err) {
      console.warn('[lab] model3d: 치수를 열지 못했습니다.', err);
      const wait = shell.querySelector('.m3d-wait');
      if (wait) wait.textContent = '불러오지 못했습니다. 잠시 뒤에 다시 눌러 주세요.';
      else closePanel();
    }
  }

  function closePanel({ restore = true, focus = true } = {}) {
    if (!S.open) return;
    S.open = null;
    S.view?.hide();
    document.body.classList.remove('m3d-open');
    document.documentElement.classList.remove('m3d-open');
    shell.setAttribute('aria-hidden', 'true');
    syncMarks();
    if (restore && S.mapWasOpen) app.setPanel(true, false);
    S.mapWasOpen = false;
    const back = S.opener?.isConnected ? S.opener : document.querySelector('.m3d-entry');
    S.opener = null;
    if (focus) back?.focus({ preventScroll: true });
  }

  // --- 본문 ---
  function button(cls, model, anchor) {
    const item = itemOf(model, anchor.item);
    const b = document.createElement('button');
    b.type = 'button'; b.className = cls;
    b.dataset.m3dModel = model.id; b.dataset.m3dItem = anchor.item;
    if (anchor.dim >= 0) b.dataset.m3dDim = String(anchor.dim);
    b.setAttribute('aria-pressed', 'false');
    b.setAttribute('aria-controls', PANEL);
    return { b, item };
  }
  // 치수 표현의 낱말을 누를 수 있게 감싼다. 글자는 공용 도우미가 본문 그대로 넣는다.
  function markButton(model, anchor) {
    const { b, item } = button('m3d-mark', model, anchor);
    b.title = `${item?.name || model.title}의 치수 보기`;
    return b;
  }
  // 다른 표시와 겹쳐 감싸지 못한 자리는 절 끝에 글자 없는 작은 표지로 남긴다(본문 글자 수가 달라지지 않는다).
  function verseMarker(model, anchor) {
    const { b, item } = button('m3d-vmark', model, anchor);
    b.setAttribute('aria-label', `${item?.name || model.title}의 치수 보기`);
    return b;
  }
  function mark(model, book, ch) {
    const byVerse = new Map();
    for (const a of anchorsFor(model, book, ch)) (byVerse.get(a.v) || byVerse.set(a.v, []).get(a.v)).push(a);
    for (const [v, list] of byVerse) {
      const p = document.querySelector(`#verses .verse[data-v="${v}"]`);
      if (!p) continue;
      const text = verseText(p).text, ranges = [], left = [];
      for (const a of list) { const r = markRange(text, a); if (r) ranges.push({ ...r, a }); else left.push(a); }
      const { skipped } = annotate(p, ranges, r => markButton(model, r.a), NAME);
      const seen = new Set();
      for (const a of [...skipped.map(r => r.a), ...left]) {
        if (seen.has(a.item)) continue;
        seen.add(a.item);
        p.append(verseMarker(model, a));
      }
    }
  }
  function renderEntries() {
    for (const old of document.querySelectorAll('.m3d-entry')) old.remove();
    let after = document.getElementById('story-entry') || document.getElementById('title');
    if (!after) return;
    for (const entry of S.here) {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'm3d-entry'; b.dataset.m3dModel = entry.id;
      b.setAttribute('aria-expanded', 'false'); b.setAttribute('aria-controls', PANEL);
      const hint = document.createElement('span');
      hint.textContent = entry.hint || '본문 치수로 보기 →';
      b.append(entry.entry || entry.title, hint);
      after.after(b); after = b;
    }
  }

  async function onChapter(token) {
    const { book, ch, ver } = S.at;
    S.here = modelsFor(S.index, book, ch);
    renderEntries();
    if (S.open && !S.here.some(m => m.id === S.open.model)) closePanel({ focus: false });
    for (const entry of S.here) {
      const model = await loadModel(entry.id);
      if (token !== S.token) return;                            // 그 사이에 다른 장으로 옮겼다
      // 표시는 개역한글 본문에만 붙인다. 근거 구절이 개역한글의 글자이기 때문이다.
      if (model && ver === (S.index.text || 'krv') && !document.querySelector(`#verses [data-lab-mark="${NAME}"], #verses .m3d-vmark`)) mark(model, book, ch);
    }
    syncMarks();
    if (S.deep) {                                               // ?m3d=모형[.항목] 으로 바로 열기
      const [modelId, itemId] = S.deep.split('.');
      if (S.here.some(m => m.id === modelId)) { S.deep = null; openPanel(modelId, itemId || null, -1, null, false); }
    }
  }
  const chapter = detail => { S.at = detail; const token = ++S.token; ready.then(() => { if (token === S.token) onChapter(token); }); };
  lab.on('chapter', chapter);
  if (app.state?.data && document.querySelector('#verses .verse')) chapter({ book: app.state.book, ch: app.state.ch, ver: app.curVer?.()?.id || 'krv' });

  document.addEventListener('click', e => {
    const b = e.target.closest?.('.m3d-mark, .m3d-vmark, .m3d-entry');
    if (!b) return;
    const entry = b.classList.contains('m3d-entry'), model = b.dataset.m3dModel;
    const item = entry ? null : b.dataset.m3dItem, dim = b.dataset.m3dDim == null ? -1 : Number(b.dataset.m3dDim);
    const o = S.open;
    // 열어 둔 것을 다시 누르면 닫는다.
    if (o && o.model === model && (entry || (o.item === item && o.dim === dim))) closePanel();
    else openPanel(model, item, dim, b, e.detail === 0);
  });
  // Esc: 앱이 제 창(피드백, 성경 찾기, 역본 메뉴, 지도)을 먼저 닫고, 닫을 것이 없을 때 이 패널을 닫는다.
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape' || e.defaultPrevented || !S.open) return;
    e.preventDefault();
    closePanel();
  });
  // 지도 패널이 열리면 자리를 내준다.
  new MutationObserver(() => { if (S.open && document.body.classList.contains('panel-open')) closePanel({ restore: false, focus: false }); })
    .observe(document.body, { attributes: true, attributeFilter: ['class'] });

  window.__m3dLab = { S, openPanel, closePanel, remark: () => S.at && onChapter(++S.token) };
}
