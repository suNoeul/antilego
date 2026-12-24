// 여정 따라 읽기 (Spike 14). ?lab=journey 로 켠다. 규약은 web/lab/README.md.
// 여정 데이터(web/data/lab/journey/)를 읽어 그 여정에 속한 장에 진입점을 두고,
// 장면을 넘길 때마다 본문을 근거 절로 옮긴다. 본문 글자는 바꾸지 않는다.
// 이동과 "읽던 곳으로"는 기존 읽기 흐름(app.readingTrail)을 그대로 쓴다.
const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
};
const button = (text, cls, action) => {
  const n = el('button', cls, text); n.type = 'button';
  n.addEventListener('click', action); return n;
};
const WHY = {
  uncertain: '위치가 확정되지 않아 지도에 표시하지 않습니다.',
  water: '바다 이름이어서 지도에 한 점으로 표시하지 않습니다.',
};

export async function init(app, lab) {
  const { $, state } = app;
  const storyRoot = $('story-block'), oldEntry = $('story-entry');
  if (!storyRoot || !oldEntry) return;
  lab.css('journey.css');
  const html = document.documentElement;
  // active = { j: 여정, i: 지금 장면, block, parts, label }
  // hooks 는 지도 쪽(web/lab/journey/map.js)이 채운다. 못 불러와도 장면 이동은 그대로 동작한다.
  const J = { ready: false, index: [], files: new Map(), active: null, pending: null, hooks: {}, WHY };
  const safe = fn => (...args) => { try { return fn(...args); } catch (e) { console.warn('[lab] journey', e); } };
  const bookAt = id => (state.index?.books || []).findIndex(b => b.id === id);
  const abbr = id => app.bookOf(id)?.abbr || id;
  const refText = s => `${abbr(s.ref[0])} ${s.ref[1]}:${s.ref[2]}`;

  // --- 진입점: 이 장이 속한 여정마다 하나 ---
  const entries = el('div', 'journey-entries'); entries.id = 'journey-entries';
  oldEntry.after(entries);
  function renderEntries() {
    const list = !J.ready || J.active ? [] : J.index.filter(j =>
      j.spans.some(([b, from, to]) => b === state.book && state.ch >= from && state.ch <= to));
    const key = list.map(j => j.id).join(' ');
    if (entries.dataset.key === key) return;
    entries.dataset.key = key;
    entries.replaceChildren(...list.map(j => {
      const b = button(j.title + ' ', 'story-entry journey-entry', safe(() => start(j.id)));
      b.dataset.journey = j.id;
      b.append(el('span', '', `${j.scenes}장면 따라 읽기 →`));
      return b;
    }));
  }

  const load = id => {
    if (!J.files.has(id)) {
      J.files.set(id, app.getJSON(`lab/journey/${id}.json`).then(j => {
        if (j?.schema !== 1 || !Array.isArray(j.scenes) || j.scenes.length < 2) throw new Error('여정 형식이 다릅니다.');
        return j;
      }).catch(e => { J.files.delete(id); throw e; }));
    }
    return J.files.get(id);
  };

  // 기본 데이터의 한글 표기가 본문 이름과 맞는 곳만 지명 선택(지명 카드·본문 강조)까지 한다.
  const selectable = s => { const p = state.places[s.place]; return !!p && s.name.startsWith(p.ko || ''); };

  async function start(id, at) {
    let j;
    try { j = await load(id); } catch (e) { console.warn('[lab] journey: 여정을 불러오지 못했습니다.', e); return; }
    if (J.active) finish(false);
    // 지금 읽는 장의 첫 장면에서 시작한다. 그 장에 장면이 없으면 바로 다음 장면.
    let i = Number.isInteger(at) ? at : j.scenes.findIndex(s => s.ref[0] === state.book && s.ref[1] === state.ch);
    if (i < 0) {
      const here = bookAt(state.book);
      i = j.scenes.findIndex(s => bookAt(s.ref[0]) > here || s.ref[0] === state.book && s.ref[1] > state.ch);
    }
    if (i < 0 || i >= j.scenes.length) i = j.scenes.length - 1;
    const parts = build(j);
    J.active = { j, i, block: parts.block, parts, label: storyRoot.getAttribute('aria-label') };
    storyRoot.replaceChildren(parts.block);
    storyRoot.hidden = false;
    storyRoot.setAttribute('aria-label', j.title);
    html.classList.add('journey-on');
    renderEntries();
    J.hooks.start?.(J.active);
    open(i);
    focusLater(parts.ref);
  }
  // 패널이 막 열리는 첫 프레임에는 아직 보이지 않아 초점을 받지 못한다. 보일 때까지 몇 프레임 다시 시도한다.
  function focusLater(target, tries = 20) {
    target.focus({ preventScroll: true });
    if (document.activeElement !== target && tries > 0 && J.active && target.isConnected) {
      requestAnimationFrame(safe(() => focusLater(target, tries - 1)));
    }
  }

  function build(j) {
    const block = el('div', 'journey-block'); block.dataset.journey = j.id;
    const head = el('div', 'story-head'), eyebrow = el('span', 'context-eyebrow');
    head.append(eyebrow, button('끝내기', 'context-text-button journey-end', safe(() => finish(true))));
    const steps = el('div', 'journey-steps'); steps.setAttribute('aria-hidden', 'true');
    steps.append(...j.scenes.map(() => el('i')));
    const title = el('h2', 'story-title'), quote = el('p', 'journey-quote'), note = el('p', 'journey-note');
    const controls = el('div', 'story-controls');
    const prev = button('← 이전', 'context-text-button journey-prev', safe(() => step(-1)));
    const ref = button('', 'context-text-button story-ref', safe(() => visit()));
    const next = button('다음 →', 'context-text-button journey-next', safe(() => step(1)));
    controls.append(prev, ref, next);
    const list = el('details', 'journey-list'), summary = el('summary'), ol = el('ol', 'journey-scenes');
    const items = j.scenes.map((s, n) => {
      const b = button('', 'journey-scene', safe(() => open(n)));
      b.append(el('span', 'journey-num', String(n + 1)), el('span', 'journey-name', s.title),
        el('span', 'journey-ref', refText(s)), el('span', 'context-status'));
      const li = el('li'); li.append(b); ol.append(li);
      return b;
    });
    list.append(summary, ol);
    const limit = el('p', 'story-limit', `주요 장면 ${j.scenes.length}개 · 실제 이동 경로를 그린 지도가 아닙니다.`);
    const status = el('span', 'context-status'); status.setAttribute('role', 'status');
    block.append(head, steps, title, quote, note, controls, list, limit, status);
    return { block, eyebrow, steps: [...steps.children], title, quote, note, prev, ref, next, summary, items, limit, status };
  }

  function render() {
    const a = J.active; if (!a) return;
    const { j, i, parts } = a, s = j.scenes[i], n = j.scenes.length;
    parts.eyebrow.textContent = `${j.title} · ${i + 1} / ${n}`;
    parts.title.textContent = s.title;
    const lead = s.cut === 'lead' || s.cut === 'both', tail = s.cut === 'tail' || s.cut === 'both';
    parts.quote.textContent = `“${lead ? '…\u00a0' : ''}${s.quote}${tail ? '\u00a0…' : ''}”`;
    // 인용문은 언제나 개역한글이다. 다른 역본을 읽는 중이면 그 사실을 적는다.
    if (app.curVer?.()?.id !== 'krv') parts.quote.append(el('span', 'journey-cite', '개역한글'));
    const notes = [J.hooks.note?.(s), s.note].filter(Boolean);
    parts.note.textContent = notes.join(' ');
    parts.note.hidden = !notes.length;
    parts.prev.disabled = i === 0;
    parts.next.disabled = i === n - 1;
    parts.ref.textContent = `${refText(s)} 본문`;
    parts.summary.textContent = `장면 목록 · 지나온 ${i} · 남은 ${n - 1 - i}`;
    parts.steps.forEach((dot, k) => { dot.className = k < i ? 'is-passed' : k === i ? 'is-current' : ''; });
    parts.items.forEach((b, k) => {
      b.className = 'journey-scene ' + (k < i ? 'is-passed' : k === i ? 'is-current' : 'is-upcoming');
      if (k === i) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
      b.lastChild.textContent = k < i ? ' 지나온 장면' : k === i ? ' 지금 장면' : ' 남은 장면';
    });
    parts.status.textContent = `${j.title} ${i + 1} / ${n} · ${s.title}`;
    app.relayout();
    J.hooks.render?.(a);
  }

  function open(i) {
    const a = J.active;
    if (!a || i < 0 || i >= a.j.scenes.length) return;
    a.i = i;
    render();
    visit();
    // 다른 구절 목록을 보던 패널 스크롤이 남아도 장면 조작부부터 보인다.
    const aside = storyRoot.closest('aside'); if (aside) aside.scrollTop = 0;
  }
  function step(d) {
    const a = J.active; if (!a) return;
    const control = d > 0 ? a.parts.next : a.parts.prev;
    open(a.i + d);
    if (control.disabled && document.activeElement === control) a.parts.ref.focus({ preventScroll: true });
  }

  // 근거 절로 이동한다. 주소가 이미 같으면 apply 알림이 오지 않으므로 바로 도착 처리한다.
  function visit() {
    const a = J.active; if (!a) return;
    const s = a.j.scenes[a.i], [book, ch, v] = s.ref, p = selectable(s) ? s.place : null;
    const hash = `#${book}.${ch}${p ? '/' + p : ''}`, same = location.hash === hash;
    J.pending = same ? null : hash;
    J.hooks.leave?.(a, s);
    app.readingTrail.visit(p ? { book, ch, v, p } : { book, ch, v });
    if (same) arrive();
  }
  function markVerse() {
    for (const v of document.querySelectorAll('.journey-verse')) v.classList.remove('journey-verse');
    const a = J.active; if (!a) return;
    const [book, ch, v] = a.j.scenes[a.i].ref;
    if (state.book === book && state.ch === ch) document.querySelector(`.verse[data-v="${v}"]`)?.classList.add('journey-verse');
  }
  function arrive() {
    const a = J.active; if (!a) return;
    markVerse();
    J.hooks.arrive?.(a, a.j.scenes[a.i]);
  }

  function finish(focusBack) {
    const a = J.active; if (!a) return;
    J.active = null; J.pending = null;
    safe(() => J.hooks.end?.(a))();
    markVerse();
    if (a.block.isConnected) { storyRoot.hidden = true; storyRoot.replaceChildren(); }
    if (a.label != null) storyRoot.setAttribute('aria-label', a.label);
    html.classList.remove('journey-on');
    renderEntries();
    app.relayout();
    if (focusBack) (entries.querySelector(`[data-journey="${a.j.id}"]`) || $('loc'))?.focus({ preventScroll: true });
  }

  // 기존 흐름이 이야기 자리를 비우면(다른 장으로 이동, "읽던 곳으로") 여정도 끝난다.
  new MutationObserver(safe(() => { if (J.active && !J.active.block.isConnected) finish(false); }))
    .observe(storyRoot, { childList: true });
  lab.on('apply', () => {
    renderEntries();
    if (J.active && J.pending && location.hash === J.pending) { J.pending = null; arrive(); }
  });
  lab.on('chapter', () => { if (J.active) { render(); markVerse(); } });

  J.api = { open, render };
  window.__labJourney = { J, start, open, step, finish, load };
  import(lab.url('journey/map.js')).then(m => m.attach(app, lab, J))
    .catch(e => console.warn('[lab] journey: 지도 표시를 불러오지 못했습니다.', e));
  // 목록을 받는 동안 읽기를 붙잡지 않는다. 실패하면 기존 삼손 데모가 그대로 남는다.
  app.getJSON('lab/journey/index.json').then(safe(data => {
    if (data?.schema !== 1 || !Array.isArray(data.journeys)) throw new Error('여정 목록 형식이 다릅니다.');
    J.index = data.journeys.filter(j => j && j.id && j.title && Array.isArray(j.spans));
    J.ready = true;
    html.classList.add('journey-ready');
    renderEntries();
  })).catch(e => console.warn('[lab] journey: 여정 목록을 불러오지 못했습니다.', e));
}
