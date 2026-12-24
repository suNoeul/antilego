// 본문 치수 패널의 내용: 고른 항목의 치수와 근거 절, 항목 목록, 치수 표, 가정. 처음 열 때 불러온다.
// 인용하는 구절은 데이터에 적어 둔 개역한글 본문 그대로다(검사가 절 본문과 대조한다).
import { fmtRange, fmtCubits } from './core.js?v=__V__';
import { parseRef, itemOf } from './text.js?v=__V__';

const h = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
const btn = (cls, text) => { const b = h('button', cls, text); b.type = 'button'; return b; };

export function createView({ app, shell, onClose, onSelect }) {
  const st = { model: null, sel: null, dim: -1, shown: false };
  shell.textContent = '';
  const head = h('header', 'm3d-head'), heading = h('div', 'm3d-heading');
  const title = h('h2', 'm3d-title'), subtitle = h('p', 'm3d-subtitle');
  title.id = 'm3d-title'; title.tabIndex = -1;
  heading.append(h('p', 'm3d-eyebrow', '본문 치수'), title, subtitle);
  const close = btn('m3d-close', '×');
  close.setAttribute('aria-label', '치수 닫기');
  head.append(heading, close);
  const live = h('p', 'm3d-live'); live.setAttribute('role', 'status');
  const card = h('section', 'm3d-card'); card.setAttribute('aria-label', '고른 항목');
  const items = h('nav', 'm3d-items'); items.setAttribute('aria-label', '항목');
  const tableBox = h('section', 'm3d-tablebox'), more = h('details', 'm3d-more');
  shell.append(head, live, card, items, tableBox, more);

  const refOf = ref => { const r = parseRef(ref); return r && { ...r, bk: app.bookOf(r.book) }; };
  const refText = ref => { const r = refOf(ref); return r ? `${r.bk?.abbr || r.book} ${r.ch}:${r.v}` : ref; };
  const refLong = ref => { const r = refOf(ref); return r ? `${r.bk?.ko || r.book} ${r.ch}장 ${r.v}절` : ref; };
  const roleOf = ref => { const r = parseRef(ref); return (r && (st.model.roles || []).find(x => x.book === r.book && r.ch >= x.from && r.ch <= x.to)?.id) || ''; };
  function refButton(ref, withRole = true) {
    const b = btn('m3d-ref'), role = withRole ? roleOf(ref) : '';
    b.dataset.ref = ref;
    if (role) b.append(h('span', 'm3d-role', role), ' ');
    b.append(refText(ref));
    b.setAttribute('aria-label', `${refLong(ref)}로 가기${role ? ` (${role})` : ''}`);
    return b;
  }
  // 근거: 같은 구절끼리 묶어 "구절" 출 25:10 출 37:1 로 보여 준다.
  function sources(said) {
    const box = h('div', 'm3d-src'), groups = new Map();
    for (const s of said || []) (groups.get(s.phrase) || groups.set(s.phrase, []).get(s.phrase)).push(s);
    for (const [phrase, list] of groups) {
      const line = h('span', 'm3d-quote');
      line.append(h('q', null, phrase));
      for (const s of list) line.append(' ', refButton(s.ref));
      box.append(line);
    }
    return box;
  }
  const tagged = (cls, tag, text) => { const p = h('p', cls); p.append(h('span', 'm3d-tag', tag), text); return p; };
  function row(key, value, range, said, on) {
    const r = h('div', 'm3d-dim' + (on ? ' is-on' : ''));
    r.append(h('span', 'm3d-key', key), h('span', 'm3d-val', value), h('span', 'm3d-range', range || ''), sources(said));
    return r;
  }
  const chip = it => { const b = btn('m3d-chip', it.name); b.dataset.item = it.id; b.setAttribute('aria-pressed', 'false'); return b; };
  function chipList(list) {
    const ul = h('ul', 'm3d-chips');
    for (const it of list) { const li = h('li'); li.append(chip(it)); ul.append(li); }
    return ul;
  }

  function renderCard() {
    card.textContent = '';
    const model = st.model, item = itemOf(model, st.sel);
    if (!item) {
      card.append(h('h3', 'm3d-name', `${model.title} 전체`),
        h('p', 'm3d-note', '아래 이름을 누르면 치수와 근거 절이 나옵니다. 본문에 수치가 있는 것만 실었습니다.'));
      if (model.assumptions?.length) card.append(tagged('m3d-assumed', '가정', '놓인 자리에는 가정이 섞여 있습니다. 항목마다 본문이 정한 것과 가정한 것을 나누어 적었습니다.'));
      return;
    }
    const up = item.parent && itemOf(model, item.parent);
    if (up) { const b = btn('m3d-up', `‹ ${up.name}`); b.dataset.item = up.id; card.append(b); }
    card.append(h('h3', 'm3d-name', item.name));
    if (item.sub) card.append(h('p', 'm3d-sub', item.sub));
    if (item.noDims) card.append(tagged('m3d-nodims', '치수 없음', item.noDims));
    if (item.noShape) card.append(h('p', 'm3d-note', item.noShape));
    const rows = h('div', 'm3d-dims');
    (item.dims || []).forEach((d, i) => rows.append(row(d.key, fmtCubits(d.cubits), fmtRange(d.cubits), d.said, i === st.dim)));
    for (const c of item.counts || []) rows.append(row(c.key, String(c.n), '', c.said, false));
    if (rows.children.length) card.append(rows);
    if (item.missing) card.append(h('p', 'm3d-note', item.missing));
    if (item.derived) card.append(tagged('m3d-note', '계산', `${item.derived.text} · ${fmtRange(item.derived.cubits)}`));
    if (item.place) {
      const place = h('div', 'm3d-place'), line = h('p', 'm3d-placeline');
      line.append(h('span', 'm3d-key', '자리'), ' ', item.place.summary || '');
      place.append(line, sources(item.place.said));
      if (item.place.assumed) place.append(tagged('m3d-assumed', '가정', item.place.assumed));
      card.append(place);
    }
    if (item.refs?.length) { const names = h('div', 'm3d-place'); names.append(h('p', 'm3d-placeline m3d-key', '이름이 나오는 절'), sources(item.refs)); card.append(names); }
    if (item.note) card.append(h('p', 'm3d-note', item.note));
    const kids = model.items.filter(it => it.parent === item.id);
    if (kids.length) { card.append(h('p', 'm3d-key m3d-kids', '부분')); card.append(chipList(kids)); }
  }

  function renderStatic() {
    const model = st.model;
    title.textContent = model.title;
    subtitle.textContent = model.subtitle || '';
    items.textContent = '';
    items.append(chipList(model.items.filter(it => !it.parent)));
    // 치수 표: 이름, 치수, 수치(규빗 또는 개수), 미터 범위, 근거 절
    tableBox.textContent = '';
    const table = h('table', 'm3d-table'), thead = h('thead'), hr = h('tr'), tbody = h('tbody');
    table.append(h('caption', null, `${model.title}의 치수. 미터는 1규빗을 약 45cm에서 약 52cm로 본 범위입니다.`));
    for (const name of ['이름', '치수', '수치', '미터', '근거 절']) { const th = h('th', null, name); th.scope = 'col'; hr.append(th); }
    thead.append(hr);
    for (const item of model.items) {
      const lines = [...(item.dims || []).map(d => [d.key, fmtCubits(d.cubits), fmtRange(d.cubits), d.said]),
        ...(item.counts || []).map(c => [c.key, String(c.n), '', c.said])];
      if (!lines.length) lines.push(null);
      lines.forEach((line, i) => {
        const tr = h('tr');
        if (i === 0) {
          const th = h('th'), b = btn('m3d-rowname', item.name);
          th.scope = 'rowgroup'; th.rowSpan = lines.length; b.dataset.item = item.id;
          th.append(b); tr.append(th);
        }
        const refs = h('td', 'm3d-refs');
        if (line) {
          tr.append(h('td', null, line[0]), h('td', 'm3d-num', line[1]), h('td', 'm3d-num', line[2]));
          for (const ref of new Set(line[3].map(s => s.ref))) refs.append(refButton(ref, false), ' ');
        } else {
          const td = h('td', 'm3d-none', item.noDims ? '본문에 치수 없음' : '따로 적힌 수치 없음'); td.colSpan = 3; tr.append(td);
          for (const ref of new Set([...(item.refs || []), ...(item.place?.said || [])].map(s => s.ref))) refs.append(refButton(ref, false), ' ');
        }
        tr.append(refs);
        tbody.append(tr);
      });
    }
    table.append(thead, tbody);
    const scroll = h('div', 'm3d-scroll'); scroll.append(table);
    tableBox.append(h('h3', 'm3d-h', '치수 표'), scroll);
    more.textContent = '';
    more.append(h('summary', null, '가정과 싣지 않은 것'));
    const list = (name, lines) => { if (!lines?.length) return; const ul = h('ul'); for (const t of lines) ul.append(h('li', null, t)); more.append(h('h4', null, name), ul); };
    list('가정', model.assumptions); list('싣지 않은 것', model.omitted);
    more.append(h('h4', null, '규빗 환산'),
      h('p', null, '규빗의 길이는 하나로 정해져 있지 않아, 약 45cm(보통 규빗)와 약 52cm(긴 규빗) 사이의 범위로 적었습니다. 인용한 구절은 개역한글 본문 그대로입니다.'));
  }

  function syncChips() {
    const chain = new Set();
    for (let it = itemOf(st.model, st.sel); it; it = it.parent && itemOf(st.model, it.parent)) chain.add(it.id);
    for (const b of shell.querySelectorAll('.m3d-chip')) b.setAttribute('aria-pressed', String(chain.has(b.dataset.item)));
  }
  function select(id, dim = -1, quiet = false) {
    const item = itemOf(st.model, id);
    st.sel = item ? item.id : null; st.dim = item ? dim : -1;
    renderCard(); syncChips();
    live.textContent = item ? `${item.name}. ${(item.dims || []).map(d => `${d.key} ${fmtCubits(d.cubits)}`).join(', ') || item.noDims || ''}` : `${st.model.title} 전체`;
    shell.scrollTop = 0;
    if (!quiet) onSelect?.(st.sel, st.dim);
  }

  shell.addEventListener('click', e => {
    const t = e.target.closest?.('button');
    if (!t || !shell.contains(t)) return;
    if (t === close) onClose?.();
    else if (t.dataset.ref) { const r = parseRef(t.dataset.ref); if (r) app.navVerse(r.book, r.ch, r.v); }
    else if (t.dataset.item) select(t.classList.contains('m3d-chip') && t.dataset.item === st.sel ? null : t.dataset.item);
  });

  const view = {
    show(model, itemId, { dim = -1, focus = false } = {}) {
      if (st.model !== model) { st.model = model; renderStatic(); }
      st.shown = true;
      select(itemId, dim, true);
      if (focus) title.focus({ preventScroll: true });
    },
    hide() { st.shown = false; },
    get state() { return { model: st.model?.id || null, sel: st.sel, dim: st.dim, shown: st.shown }; },
  };
  window.__m3d = view;
  return view;
}
