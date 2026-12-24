// 인물 각주 (?lab=people). 본문의 사람 이름을 누르면 읽던 자리 옆에 작은 카드가 열린다. 개역한글·KJV·BSB에서 쓴다.
// 이름·부모·나오는 절만 보여준다(STEPBible TIPNR, CC BY 4.0). 사람에 대한 평가나 해설은 넣지 않는다.
// 자료와 연결 방법: spikes/16-people/RESULT.md
const NAME = 'people';
const VERSIONS = { krv: 'en', kjv: 'ko', bsb: 'ko' };      // 인물 자료가 있는 역본 → 카드 제목 옆에 함께 적는 이름의 언어
const OPEN_ALL = 40;        // 이 책에 나오는 절이 이보다 많으면 장마다 접어 둔다

const hasFinal = word => (word.charCodeAt(word.length - 1) - 0xAC00) % 28 > 0;
const childOf = (father, mother, sex) => {
  const and = /[A-Za-z]$/.test(father || '') ? ',' : hasFinal(father || ' ') ? '과' : '와';     // 영어 이름 뒤에는 조사를 붙이지 않는다
  const parent = father && mother ? `${father}${and} ${mother}` : father || mother;
  return parent ? `${parent}의 ${sex === 'F' ? '딸' : '아들'}` : '';
};
const parseRef = ref => { const [book, ch, v] = ref.split('.'); return { book, ch: +ch, v: +v }; };

function el(tag, props = {}, ...kids) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...kids.filter(k => k !== null && k !== ''));
  return node;
}

export async function init(app, lab) {
  const { annotate } = await import(lab.url('annotate.js'));
  lab.css('people.css');
  const $ = id => document.getElementById(id);
  const read = document.querySelector('article.read'), verses = $('verses'), status = $('reading-status');
  const koName = id => app.bookOf(id)?.ko || id;
  const shortRef = ref => { const r = parseRef(ref); return `${app.bookOf(r.book)?.abbr || r.book} ${r.ch}:${r.v}`; };

  // ------------------------------------------------------------ 자료
  const books = new Map();
  const load = path => {
    if (!books.has(path)) {
      const job = app.getJSON(`lab/people/${path}.json`);
      books.set(path, job);
      job.catch(() => books.delete(path));       // 다음 장에서 다시 받아 본다
    }
    return books.get(path);
  };

  // ------------------------------------------------------------ 본문 표시
  let data = null, drawn = '', ticket = 0;       // drawn: 표시까지 마친 장 'Judg.6' (자료가 없는 역본이면 그대로 마친 것으로 본다)
  async function decorate({ book, ch, ver }) {
    close();
    const mine = ++ticket;
    data = null; drawn = '';
    let next = null;
    if (VERSIONS[ver]) {
      try { next = await load(`${ver}/${book}`); } catch { /* 자료를 받지 못해도 본문은 그대로 읽힌다 */ }
      if (mine !== ticket) return;
    }
    data = next;
    const rows = new Map();
    for (const [v, s, e, n] of data?.marks[ch] || []) {
      if (!rows.has(v)) rows.set(v, []);
      rows.get(v).push({ s, e, n });
    }
    for (const [v, ranges] of rows) {
      const p = verses.querySelector(`.verse[data-v="${v}"]`);
      // <button>은 글자 한 칸처럼 취급되어 줄바꿈 자리가 바뀐다. 늦게 붙는 표시라서 줄이 움직이지 않게 span을 쓴다.
      if (p) annotate(p, ranges, r => {
        const word = el('span', { className: 'person', tabIndex: 0 });
        word.setAttribute('role', 'button');
        word.setAttribute('aria-haspopup', 'dialog');
        word.setAttribute('aria-expanded', 'false');
        word.dataset.person = data.people[r.n].id;
        word.dataset.at = `${v}.${r.s}`;
        word.dataset.n = r.n;
        return word;
      }, NAME);
    }
    drawn = `${book}.${ch}`;
    arrive();
  }

  // ------------------------------------------------------------ 카드
  let card = null, source = null;                // 열린 카드와 그 카드를 연 이름
  function close(refocus = false) {
    if (!card) return;
    const word = source;
    card.remove(); card = source = null;
    word.setAttribute('aria-expanded', 'false');
    if (refocus && word.isConnected) word.focus({ preventScroll: true });
  }

  function refButton(ref, text, here, label) {
    const b = el('button', { type: 'button', className: 'person-ref', textContent: text });
    b.dataset.ref = ref;
    if (label) b.setAttribute('aria-label', label);
    if (here) b.setAttribute('aria-current', 'true');
    return b;
  }

  // 이 책에서 그 사람이 나오는 절을 장별로 모은다.
  function placesInBook(n) {
    const out = [];
    for (const [ch, marks] of Object.entries(data.marks)) {
      const vs = [...new Set(marks.filter(m => m[3] === n).map(m => m[0]))];
      if (vs.length) out.push([+ch, vs]);
    }
    return out;
  }

  function open(word) {
    close();
    const n = +word.dataset.n, person = data.people[n], called = word.textContent;
    const at = parseRef(`${app.state.book}.${app.state.ch}.${parseInt(word.dataset.at, 10)}`);
    const isHere = (ch, v) => ch === at.ch && v === at.v;
    const x = el('button', { type: 'button', className: 'person-x', textContent: '×' });
    x.setAttribute('aria-label', '인물 카드 닫기');
    const title = el('h2', { id: 'person-card-name', className: 'person-name' }, called, ' ',
      el('span', { className: 'person-alt', lang: VERSIONS[data.version], textContent: person.names[called] || '' }));
    const facts = el('dl', { className: 'person-facts' });
    const fact = (name, ...value) => facts.append(el('dt', { textContent: name }), el('dd', {}, ...value));

    const rest = Object.keys(person.names).filter(k => k !== called);
    if (rest.length) fact('다른 이름', rest.join(', '));
    const first = parseRef(person.first), firstHere = first.book === at.book && isHere(first.ch, first.v);
    fact('처음 나오는 곳', firstHere ? '이 절'
      : refButton(person.first, `${koName(first.book)} ${first.ch}:${first.v}`, false));

    const places = placesInBook(n), total = places.reduce((sum, [, vs]) => sum + vs.length, 0);
    const list = el('div', { className: 'person-verses' });
    list.setAttribute('role', 'group');
    list.setAttribute('aria-label', `${koName(at.book)}에서 나오는 절`);
    for (const [ch, vs] of places) {
      const buttons = vs.map(v => refButton(`${at.book}.${ch}.${v}`, String(v), isHere(ch, v), `${ch}장 ${v}절`));
      if (total <= OPEN_ALL) list.append(el('div', { className: 'person-ch' }, el('span', { textContent: `${ch}장` }), ...buttons));
      else list.append(el('details', { className: 'person-ch', open: ch === at.ch },
        el('summary', { textContent: `${ch}장 · ${vs.length}개 절` }), ...buttons));
    }
    const onlyHere = total === 1 && isHere(places[0][0], places[0][1][0]);
    fact(`${koName(at.book)}에서`, onlyHere ? '이 절에만 나옵니다' : `${total}개 절에 나옵니다`);   // "64절에"는 64번째 절로 읽힌다

    const [count, others] = person.same?.[called] || [0, []];
    const same = others.map(i => {
      const [sex, father, mother, ref] = data.others[i], whose = childOf(father, father ? null : mother, sex);
      return whose ? `${whose}(${shortRef(ref)})` : `${shortRef(ref)}에 나오는 사람`;
    });
    const child = childOf(person.father, person.mother, person.sex);
    card = el('section', { className: 'person-card', tabIndex: -1 }, x, title,
      child && el('p', { className: 'person-child', textContent: child }), facts, onlyHere ? null : list,
      count ? el('p', { className: 'person-same', textContent:
        `다른 ${called}: ${same.join(', ')}${count > same.length ? `, 그 밖에 ${count - same.length}명` : ''}` }) : '');
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-labelledby', 'person-card-name');
    source = word;
    word.setAttribute('aria-expanded', 'true');
    read.append(card);
    place(true);
    card.focus({ preventScroll: true });
    // 절이 많은 사람은 지금 읽는 장이 목록 맨 위에 오게 한다. 그래도 지금 절이 가려지면 그 절까지 내린다.
    const now = list.querySelector('[aria-current]');
    if (now) {
      const from = node => node.offsetTop - list.offsetTop;
      list.scrollTop = Math.max(from(now.parentNode), from(now) + now.offsetHeight - list.clientHeight);
    }
  }

  // 이름 바로 아래(자리가 없으면 위)에 놓는다. 카드는 본문과 함께 움직인다.
  function place(reveal = false) {
    if (!card) return;
    const box = read.getBoundingClientRect(), lines = source.getClientRects(), a = lines[lines.length - 1];
    if (!a) return;
    card.style.left = `${Math.round(Math.min(Math.max(0, a.left - box.left - 12), Math.max(0, box.width - card.offsetWidth)))}px`;
    const panel = $('panel').getBoundingClientRect();
    const sheet = app.state.open && panel.width >= innerWidth - 1;          // 좁은 화면에서는 지도가 아래쪽 시트로 열린다
    let bottom = (sheet ? Math.min(panel.top, innerHeight) : innerHeight) - 8;
    const fabs = document.querySelector('.fabs').getBoundingClientRect(), c = card.getBoundingClientRect();
    if (fabs.left < c.right && fabs.right > c.left) bottom = Math.min(bottom, fabs.top - 8);   // 모바일의 지도·피드백 버튼
    const trail = [...document.querySelectorAll('.reading-return')].find(b => b.offsetParent);
    const top = document.querySelector('.topbar').getBoundingClientRect().bottom + (trail ? trail.offsetHeight : 0) + 8;
    // 지도 시트가 열려 자리가 좁으면 절 목록을 줄여서 맞춘다.
    const list = card.querySelector('.person-verses');
    if (list) {
      list.style.maxHeight = '';
      const over = card.offsetHeight - (bottom - top - a.height - 6);
      if (over > 0) list.style.maxHeight = `${Math.max(76, list.offsetHeight - over)}px`;
    }
    const h = card.offsetHeight, below = a.bottom + 6, above = source.getClientRects()[0].top - 6 - h;
    const up = below + h > bottom && above >= top;
    card.style.top = `${Math.round((up ? above : below) - box.top)}px`;
    if (reveal && !up && below + h > bottom) window.scrollBy(0, Math.min(below + h - bottom, a.top - top));
  }

  verses.addEventListener('click', e => {
    const word = e.target.closest?.('.person');
    if (!word || !verses.contains(word)) return;
    if (word === source) close(true); else open(word);
  });
  verses.addEventListener('keydown', e => {
    if ((e.key !== 'Enter' && e.key !== ' ') || !e.target.matches?.('.person')) return;
    e.preventDefault();
    e.target.click();
  });
  read.addEventListener('click', e => {
    if (e.target.closest?.('.person-x')) close(true);
    const ref = e.target.closest?.('.person-ref')?.dataset.ref;
    if (ref) move(parseRef(ref));
  });
  // 카드와 이름이 아닌 곳을 누르면 닫는다. pointerdown이 아니라 click이라서, 손가락으로 본문을 밀어 올릴 때는 닫히지 않는다.
  const outside = node => card && !card.contains(node) && !node?.closest?.('.person');
  document.addEventListener('click', e => { if (outside(e.target)) close(); }, true);
  document.addEventListener('focusin', e => { if (outside(e.target)) close(); });
  // 카드는 문서 맨 뒤에 붙어 있다. 탭으로 카드의 끝을 벗어나면 꼬리말이 아니라 누른 이름으로 돌아간다.
  read.addEventListener('keydown', e => {
    if (e.key !== 'Tab' || !card?.contains(e.target)) return;
    const stops = [...card.querySelectorAll('button, summary')].filter(b => b.tagName === 'SUMMARY' || !b.closest('details:not([open])'));   // 접힌 장의 절은 탭이 가지 않는다
    if (e.shiftKey ? e.target === card || e.target === stops[0] : e.target === stops[stops.length - 1]) {
      e.preventDefault(); close(true);
    }
  });
  // Esc는 맨 위에 있는 것 하나만 닫는다. 성경 찾기·역본 메뉴·피드백이 열려 있으면 그쪽이 먼저다.
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape' || !card || app.fb?.open || app.pick?.open || app.verMenuOpen?.()) return;
    e.preventDefault(); e.stopImmediatePropagation();
    close(true);
  }, true);
  new ResizeObserver(() => place()).observe(read);

  // 출처는 카드마다 되풀이하지 않고 다른 출처와 함께 꼬리말에 한 줄로 적는다(CC BY 4.0).
  const link = (href, text) => el('a', { href, target: '_blank', rel: 'noopener', textContent: text });
  $('attr-line').after(el('p', { className: 'attr-people' }, '인물 자료: ',
    link('https://github.com/STEPBible/STEPBible-Data', 'STEPBible TIPNR'), ' (',
    link('https://creativecommons.org/licenses/by/4.0/', 'CC BY 4.0'), '), 역본의 표기에 맞추어 고쳐 씀'));

  // ------------------------------------------------------------ 다른 절로 갔다가 읽던 곳으로
  // 지도 패널의 "읽던 곳으로"(app.readingTrail)는 패널을 열면서 움직인다. 인물 카드는 패널을 건드리지 않아야 해서
  // 돌아갈 자리를 따로 기억한다. 이미 지도 쪽에 돌아갈 자리가 있으면 그것을 그대로 쓴다.
  let origin = null, goal = null;                // goal: 옮겨 가는 중인 자리 { book, ch, … }
  const back = el('button', { type: 'button', className: 'reading-return people-return', hidden: true });
  $('reading-return').after(back);
  const setOrigin = o => {
    origin = o; back.hidden = !o;
    back.textContent = o ? `← 읽던 곳으로 · ${koName(o.book)} ${o.ch}장` : '';
  };

  function move(to) {
    const { book, ch, sel } = app.state;
    if (!origin && !app.readingTrail.origin) {
      const at = source.dataset.at;
      setOrigin({ book, ch, sel, y: window.scrollY, at, v: parseInt(at, 10) });
    }
    goal = { ...to, person: source.dataset.person };
    close();
    app.navVerse(to.book, to.ch, to.v);
    if (to.book === book && to.ch === ch) arrive();
  }
  back.addEventListener('click', () => {
    const o = origin, { book, ch, sel } = app.state;
    setOrigin(null); close();
    goal = { ...o, restore: true };
    if (o.book === book && o.ch === ch && o.sel === sel) arrive();
    else app.go(o.book, o.ch, o.sel);
  });

  // 장이 다 그려지고 표시까지 붙은 뒤에 마무리한다. 그 사이 다른 곳으로 갔으면 그만둔다.
  let applied = '';
  function arrive() {
    if (!goal) return;
    const here = `${app.state.book}.${app.state.ch}`;
    if (`${goal.book}.${goal.ch}` !== here) return;
    if (applied !== here || drawn !== here) return;
    const g = goal; goal = null;
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (`${app.state.book}.${app.state.ch}` !== here) return;
      const verse = verses.querySelector(`.verse[data-v="${g.v}"]`);
      const word = g.restore ? verse?.querySelector(`.person[data-at="${g.at}"]`)
        : [...(verse?.querySelectorAll('.person') || [])].find(w => w.dataset.person === g.person);
      if (g.restore) window.scrollTo(0, g.y);
      (word || $('loc')).focus({ preventScroll: true });
      status.textContent = g.restore ? `${koName(g.book)} ${g.ch}장, 읽던 곳으로 돌아왔습니다.`
        : `${koName(g.book)} ${g.ch}장 ${g.v}절로 옮겼습니다.`;
    }));
  }

  lab.on('chapter', d => { applied = ''; decorate(d); });
  lab.on('apply', ({ book, ch }) => {
    applied = `${book}.${ch}`;
    if (goal && `${goal.book}.${goal.ch}` !== applied) goal = null;
    arrive();
  });
  // 이 모듈이 준비되기 전에 첫 장이 이미 그려졌을 수 있다.
  const { state } = app;
  if (state.data && verses.querySelector('.verse')) {
    applied = `${state.book}.${state.ch}`;
    await decorate({ book: state.book, ch: state.ch, ver: state.ver });
  }
}
