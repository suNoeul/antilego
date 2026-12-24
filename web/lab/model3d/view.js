// 본문 치수 패널의 내용: 무채색 모형(3D), 고른 항목의 치수와 근거 절, 항목 목록, 치수 표, 가정. 처음 열 때 불러온다.
// 인용하는 구절은 데이터에 적어 둔 개역한글 본문 그대로다(검사가 절 본문과 대조한다).
// 모형은 본문에 규빗 수치가 있는 것만 형상으로 그린다. 색은 패널의 바탕색과 글자색을 섞은 값만 쓴다.
import { CUBIT_CM, PERSON_CM, PERSON_SHAPE, fmtRange, fmtCubits, partsOf, leavesOf, allParts, boundsOf, dimBox, sceneItems,
  basis, project, rayAt, fitCamera, pick } from './core.js?v=__V__';
import { createRenderer } from './gl.js?v=__V__';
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
  // --- 무대: 캔버스, 그 위의 글자(라벨), 시점 단추 ---
  const stage = h('div', 'm3d-stage'), canvas = h('canvas', 'm3d-canvas'), labels = h('div', 'm3d-labels'), ctl = h('div', 'm3d-ctl');
  canvas.tabIndex = 0; canvas.setAttribute('role', 'application'); canvas.setAttribute('aria-roledescription', '모형');
  labels.setAttribute('aria-hidden', 'true');
  const ctlBtn = (act, text, label) => { const b = btn('m3d-btn', text); b.dataset.act = act; if (label) b.setAttribute('aria-label', label); ctl.append(b); return b; };
  const topBtn = ctlBtn('top', '위에서'); topBtn.setAttribute('aria-pressed', 'false');
  ctlBtn('in', '+', '확대'); ctlBtn('out', '−', '축소'); ctlBtn('reset', '⟲', '처음 시점으로');
  stage.append(canvas, labels, ctl);
  const scale = h('div', 'm3d-scale'), scaleNote = h('span', 'm3d-scale-note');
  scale.setAttribute('role', 'group'); scale.setAttribute('aria-label', '규빗 환산');
  scale.append(h('span', 'm3d-key', '1규빗'));
  for (const cm of CUBIT_CM) { const b = btn('m3d-btn', `약 ${cm}cm`); b.dataset.cm = String(cm); b.setAttribute('aria-pressed', 'false'); scale.append(b); }
  scale.append(scaleNote);
  shell.append(head, stage, scale, live, card, items, tableBox, more);

  const RAD = Math.PI / 180, EL_MIN = 6 * RAD, EL_MAX = 90 * RAD, AX = { x: 0, y: 1, z: 2 };
  // 상자의 모퉁이 번호는 x + 2y + 4z (0 = 작은 쪽, 1 = 큰 쪽). 면: [법선 축, 방향, 모퉁이 넷]
  const FACES = [[1, 1, [2, 3, 7, 6]], [1, -1, [0, 1, 5, 4]], [0, 1, [1, 3, 7, 5]], [0, -1, [0, 2, 6, 4]], [2, 1, [4, 5, 7, 6]], [2, -1, [0, 1, 3, 2]]];
  const EDGES = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const pool = new Map();
  let renderer = null, tried = false, W = 0, H = 0, raf = 0, anim = null, pal = null, scene = null, frames = 0, drag = null;
  let cam = { target: [0, 0, 0], az: 0.5, el: 0.5, span: 120 };
  st.cm = CUBIT_CM[0]; st.top = false;

  const union = (a, b) => ({ min: a.min.map((v, i) => Math.min(v, b.min[i])), max: a.max.map((v, i) => Math.max(v, b.max[i])) });
  const mid = bx => bx.min.map((v, i) => (v + bx.max[i]) / 2);
  const solidBox = item => boundsOf(allParts(st.model, item).filter(q => !q.ground));

  function palette() {
    const cs = getComputedStyle(shell);
    const rgb = v => { const m = /rgba?\(([^)]+)\)/.exec(v); return m ? m[1].split(',').slice(0, 3).map(n => parseFloat(n) / 255) : null; };
    const paper = rgb(cs.backgroundColor) || [1, 1, 1], ink = rgb(cs.color) || [0, 0, 0];
    const lum = c => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2], dark = lum(paper) < lum(ink);
    const mix = t => paper.map((v, i) => v + (ink[i] - v) * t);
    // 윗면이 가장 밝게 보이도록, 다크 테마에서는 섞는 순서를 뒤집는다.
    return { paper, ink, ground: mix(dark ? 0.07 : 0.05), groundOn: mix(dark ? 0.13 : 0.10),
      face: (dark ? [0.40, 0.30, 0.22] : [0.12, 0.24, 0.33]).map(mix), faceOn: (dark ? [0.86, 0.72, 0.60] : [0.46, 0.60, 0.70]).map(mix),
      edge: mix(0.62), person: mix(0.5), mark: mix(0.6) };
  }

  // 장면: 그릴 항목, 고른 항목의 조각들, 사람이 설 자리, 화면에 담을 상자
  function buildScene() {
    const model = st.model, sel = itemOf(model, st.sel), list = sceneItems(model, st.sel);
    const on = new Set(sel ? leavesOf(model, sel).map(it => it.id) : []);
    if (sel) on.add(sel.id);
    const at = sel?.personAt || model.person?.at || null, ph = PERSON_CM / st.cm;
    const person = at && { at, h: ph, box: { min: [at[0] - ph * 0.22, 0, at[1] - ph * 0.22], max: [at[0] + ph * 0.22, ph, at[1] + ph * 0.22] } };
    const all = boundsOf(list.flatMap(partsOf)) || { min: [-1, 0, -1], max: [1, 1, 1] };
    const whole = person ? union(all, person.box) : all;
    let focus = sel ? (solidBox(sel) || boundsOf(partsOf(sel))) : null;
    focus = focus ? (person ? union(focus, person.box) : focus) : whole;
    const d = whole.max.map((v, i) => v - whole.min[i]);
    scene = { list, on, person, whole, focus, radius: Math.hypot(d[0], d[1], d[2]) + 1, alone: sel?.view === 'alone' };
  }
  const homeAngles = () => (st.top ? { az: 0, el: EL_MAX } : { az: (st.model.camera?.az ?? 30) * RAD, el: (st.model.camera?.el ?? 30) * RAD });
  function frameTo(box, { jump = false, angles = null } = {}) {
    const goal = fitCamera({ ...cam, ...(angles || {}) }, box, W / Math.max(1, H), 1.32, 7);
    if (jump || reduced.matches) { cam = goal; anim = null; } else anim = { from: cam, to: goal, t0: performance.now() };
    invalidate();
  }
  function restage(first = false) {
    const was = scene?.alone;
    buildScene();
    if (renderer && W) frameTo(scene.focus, first ? { jump: true, angles: homeAngles() } : { jump: was !== scene.alone });
  }
  function measure() {
    const w = stage.clientWidth, hh = stage.clientHeight, dpr = Math.min(2, window.devicePixelRatio || 1);
    if (w === W && hh === H && canvas.width === Math.round(w * dpr)) return false;
    W = w; H = hh; canvas.width = Math.round(w * dpr); canvas.height = Math.round(hh * dpr);
    return true;
  }
  function ensureGL() {
    if (tried) return;
    tried = true;
    renderer = createRenderer(canvas, { onRestored: () => invalidate() });
    stage.dataset.gl = renderer ? 'on' : 'off';
    if (!renderer) {                                            // WebGL이 없으면 아래의 카드와 치수 표가 그대로 대신한다
      stage.textContent = ''; scale.hidden = true;
      stage.append(h('p', 'm3d-nogl', '이 기기에서는 3D를 그릴 수 없어 치수 표로 보여 드립니다.'));
      return;
    }
    new ResizeObserver(() => { if (st.shown && measure() && scene) frameTo(scene.focus, { jump: true }); }).observe(stage);
    new MutationObserver(() => { pal = null; invalidate(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  }
  function invalidate() { if (!raf && st.shown && renderer) raf = requestAnimationFrame(frame); }
  function frame(now) {
    raf = 0;
    if (!st.shown) return;
    if (anim) {
      const k = Math.max(0, Math.min(1, (now - anim.t0) / 350)), e = k * k * (3 - 2 * k), a = anim.from, b = anim.to;
      cam = { target: a.target.map((v, i) => v + (b.target[i] - v) * e), az: a.az + (b.az - a.az) * e, el: a.el + (b.el - a.el) * e, span: a.span * Math.pow(b.span / a.span, e) };
      if (k >= 1) anim = null; else invalidate();
    }
    draw();
    frames++;
  }

  // 글자는 캔버스 위의 HTML로 놓는다. 중요한 것부터 놓고, 겹치거나 무대를 벗어나면 숨긴다.
  function place(list) {
    const used = [], seen = new Set();
    list.sort((a, b) => a.prio - b.prio);
    for (const l of list) {
      let e = pool.get(l.key);
      if (!e) {
        e = { el: h('div', l.cls) };
        for (const t of l.lines) e.el.append(h('span', null, t));
        labels.append(e.el);
        e.w = e.el.offsetWidth; e.h = e.el.offsetHeight;
        pool.set(l.key, e);
      }
      e.el.className = l.cls;
      let x = l.x, y = l.y;
      if (l.nx != null) { const k = l.gap + Math.abs(l.nx) * e.w / 2 + Math.abs(l.ny) * e.h / 2; x += l.nx * k; y += l.ny * k; }
      else if (l.above != null) y -= e.h / 2 + l.above;
      let x0 = x - e.w / 2, y0 = y - e.h / 2;
      if (l.must) { x0 = Math.max(2, Math.min(W - e.w - 2, x0)); y0 = Math.max(2, Math.min(H - e.h - 2, y0)); }
      const out = x0 < 0 || y0 < 0 || x0 + e.w > W || y0 + e.h > H;
      const hit = !l.must && used.some(u => x0 < u[2] && x0 + e.w > u[0] && y0 < u[3] && y0 + e.h > u[1]);
      if (out || hit) continue;
      e.el.style.visibility = 'visible';
      e.el.style.transform = `translate(${Math.round(x0)}px, ${Math.round(y0)}px)`;
      used.push([x0, y0, x0 + e.w, y0 + e.h]); seen.add(l.key);
    }
    for (const [key, e] of pool) if (!seen.has(key)) e.el.style.visibility = 'hidden';
  }

  function draw() {
    if (!renderer || !W || !H || !scene) return;
    pal = pal || palette();
    const L = { ground: [], solid: [], edge: [], glass: [], glassEdge: [], over: [] }, lab = [];
    const R = scene.radius * 1.5, model = st.model, sel = itemOf(model, st.sel);
    const { b: toCam, r: right } = basis(cam.az, cam.el);
    const S = q => project(cam, q, W, H);                                         // 규빗 좌표 → 화면 [x, y, 깊이]
    const N = q => [q[0] / W * 2 - 1, 1 - q[1] / H * 2, Math.max(-0.999, Math.min(0.999, -q[2] / R))];
    const tri = (arr, a, b, c, col, al = 1) => { for (const v of [a, b, c]) arr.push(v[0], v[1], v[2], col[0], col[1], col[2], al); };
    const quad = (arr, pts, col, al = 1) => { const n = pts.map(q => N(S(q))); tri(arr, n[0], n[1], n[2], col, al); tri(arr, n[0], n[2], n[3], col, al); };
    // 화면 위의 두 점을 잇는 굵기 있는 선. dash는 점선 한 토막의 길이(px).
    const stroke = (arr, A, B, width, col, al = 1, dash = 0) => {
      const dx = B[0] - A[0], dy = B[1] - A[1], len = Math.hypot(dx, dy);
      if (len < 0.5) return;
      const nx = -dy / len * width / 2, ny = dx / len * width / 2;
      const seg = (t0, t1) => {
        const a = [A[0] + dx * t0, A[1] + dy * t0, A[2] + (B[2] - A[2]) * t0], b = [A[0] + dx * t1, A[1] + dy * t1, A[2] + (B[2] - A[2]) * t1];
        const c = [[a[0] + nx, a[1] + ny, a[2]], [a[0] - nx, a[1] - ny, a[2]], [b[0] - nx, b[1] - ny, b[2]], [b[0] + nx, b[1] + ny, b[2]]].map(N);
        tri(arr, c[0], c[1], c[2], col, al); tri(arr, c[0], c[2], c[3], col, al);
      };
      if (!dash) seg(0, 1); else for (let t = 0; t < len; t += dash * 2) seg(t / len, Math.min(1, (t + dash) / len));
    };
    const line = (arr, a, b, width, col, al, dash) => stroke(arr, S(a), S(b), width, col, al, dash);
    const corners = q => {
      const lo = [q.at[0] - q.size[0] / 2, q.at[1], q.at[2] - q.size[2] / 2], hi = [q.at[0] + q.size[0] / 2, q.at[1] + q.size[1], q.at[2] + q.size[2] / 2];
      return Array.from({ length: 8 }, (_, i) => [i & 1 ? hi[0] : lo[0], i & 2 ? hi[1] : lo[1], i & 4 ? hi[2] : lo[2]]);
    };

    for (const item of scene.list) {
      const on = scene.on.has(item.id), parts = partsOf(item);
      if (item.shape === 'marker') {                              // 치수 없는 것: 자리만 표시한다
        const q = parts[0], hx = q.size[0] / 2, hz = q.size[2] / 2, s = S(q.at);
        if (item.marker === 'line') line(L.glassEdge, [q.at[0] - hx, q.at[1], q.at[2] - hz], [q.at[0] + hx, q.at[1], q.at[2] + hz], on ? 2.2 : 1.4, on ? pal.ink : pal.mark, 1, 4);
        else lab.push({ key: 'pin:' + item.id, cls: 'm3d-pin' + (on ? ' is-on' : ''), lines: [], x: s[0], y: s[1], prio: 1.5, must: true });
        continue;
      }
      for (const q of parts) {
        const c = corners(q), flat = q.size.indexOf(0);
        if (q.ground) { quad(L.ground, [c[0], c[1], c[5], c[4]], on ? pal.groundOn : pal.ground); continue; }
        if (flat >= 0) {                                          // 두께가 본문에 없는 것: 속이 비치는 면
          const loop = FACES.find(f => f[0] === flat && f[1] === -1)[2].map(i => c[i]);
          quad(L.glass, loop, pal.ink, on ? 0.26 : 0.08);
          for (let i = 0; i < 4; i++) line(L.glassEdge, loop[i], loop[(i + 1) % 4], on ? 1.6 : 1, on ? pal.ink : pal.edge, on ? 1 : 0.7);
          continue;
        }
        for (const [axis, sign, idx] of FACES) if (sign * toCam[axis] > 0) quad(L.solid, idx.map(i => c[i]), (on ? pal.faceOn : pal.face)[axis === 1 ? 0 : axis === 0 ? 1 : 2]);
        for (const [i, j] of EDGES) line(L.edge, c[i], c[j], on ? 1.8 : 1, on ? pal.ink : pal.edge);
      }
      if (item.seamAfter && parts[item.seamAfter]) {              // 다섯 폭씩 이은 두 벌 사이
        const a = parts[item.seamAfter - 1], b = parts[item.seamAfter], x = (a.at[0] + b.at[0]) / 2;
        line(L.glassEdge, [x, a.at[1], a.at[2] - a.size[2] / 2], [x, a.at[1], a.at[2] + a.size[2] / 2], 2.6, pal.ink);
      }
    }
    if (scene.person) {                                           // 크기 비교용 사람: 늘 정면으로 선 납작한 실루엣과 발밑의 원반
      const { at, h: ph } = scene.person, head = S([at[0], ph, at[1]]);
      for (const poly of PERSON_SHAPE) {
        const pts = poly.map(([u, v]) => N(S([at[0] + right[0] * u * ph, v * ph, at[1] + right[2] * u * ph])));
        for (let i = 1; i < pts.length - 1; i++) tri(L.solid, pts[0], pts[i], pts[i + 1], pal.person);
      }
      const ring = Array.from({ length: 14 }, (_, i) => N(S([at[0] + Math.cos(i / 14 * 2 * Math.PI) * ph * 0.13, 0, at[1] + Math.sin(i / 14 * 2 * Math.PI) * ph * 0.13])));
      for (let i = 1; i < 13; i++) tri(L.solid, ring[0], ring[i], ring[i + 1], pal.person);
      lab.push({ key: 'person', cls: 'm3d-l-person', lines: [`사람 ${PERSON_CM}cm`], x: head[0], y: head[1], above: 4, prio: 3 });
    }
    // 고른 항목의 치수선: 가로 치수는 화면 아래쪽 모서리에, 세로 치수는 왼쪽 모서리에 건다.
    const dimension = d => {
      const a = AX[d.axis], o = [0, 1, 2].filter(i => i !== a), bx = d.box, center = S(mid(bx));
      let best = null;
      for (const s0 of [0, 1]) for (const s1 of [0, 1]) {
        const p0 = [0, 0, 0], p1 = [0, 0, 0];
        p0[a] = bx.min[a]; p1[a] = bx.max[a];
        p0[o[0]] = p1[o[0]] = s0 ? bx.max[o[0]] : bx.min[o[0]];
        p0[o[1]] = p1[o[1]] = s1 ? bx.max[o[1]] : bx.min[o[1]];
        const A = S(p0), B = S(p1), mx = (A[0] + B[0]) / 2, my = (A[1] + B[1]) / 2, score = a === 1 ? -mx : my;
        if (!best || score > best.score) best = { A, B, mx, my, score };
      }
      const dx = best.B[0] - best.A[0], dy = best.B[1] - best.A[1], len = Math.hypot(dx, dy);
      if (len < 8) return;                                        // 위에서 볼 때의 높이처럼 화면에서 길이가 없으면 건너뛴다
      let nx = -dy / len, ny = dx / len;
      if ((best.mx - center[0]) * nx + (best.my - center[1]) * ny < 0) { nx = -nx; ny = -ny; }
      const off = (pt, k) => [pt[0] + nx * k, pt[1] + ny * k, 0], w = d.on ? 2.2 : 1.3;
      stroke(L.over, off(best.A, 9), off(best.B, 9), w, pal.ink, 1, d.dash ? 4 : 0);
      stroke(L.over, off(best.A, 5), off(best.A, 13), w, pal.ink); stroke(L.over, off(best.B, 5), off(best.B, 13), w, pal.ink);
      lab.push({ key: 'dim:' + d.text + d.sub, cls: 'm3d-l-dim' + (d.on ? ' is-on' : ''), lines: [d.text, d.sub], x: best.mx, y: best.my, nx, ny, gap: 15, prio: d.on ? 0 : 1, must: true });
    };
    if (sel) {
      const box = dimBox(model, sel);
      if (box) (sel.dims || []).forEach((d, i) => { if (d.axis in AX) dimension({ axis: d.axis, text: `${d.key} ${fmtCubits(d.cubits)}`, sub: fmtRange(d.cubits), on: i === st.dim, box }); });
      const whole = sel.derived && solidBox(sel);
      if (whole) dimension({ axis: sel.derived.axis, text: `${fmtCubits(sel.derived.cubits)}(계산)`, sub: fmtRange(sel.derived.cubits), dash: true, box: whole });
    }
    // 이름과 방위
    const named = scene.alone ? [sel] : model.items.filter(it => (!it.parent || it === sel) && it.view !== 'alone');
    named.forEach((it, i) => {
      const bx = solidBox(it);
      if (!bx || (it !== sel && partsOf(it).some(q => q.ground))) return;
      const s = S([(bx.min[0] + bx.max[0]) / 2, bx.max[1], (bx.min[2] + bx.max[2]) / 2]);
      lab.push({ key: 'name:' + it.id, cls: 'm3d-l-name' + (it === sel ? ' is-on' : ''), lines: [it.shape === 'marker' ? `${it.name} · 치수 없음` : it.name],
        x: s[0], y: s[1], above: it.shape === 'marker' ? 9 : 5, prio: it === sel ? 0.5 : 4 + i });
    });
    if (!scene.alone) for (const [name, at] of Object.entries(model.compass || {})) { const s = S(at); lab.push({ key: 'compass:' + name, cls: 'm3d-l-compass', lines: [name], x: s[0], y: s[1], prio: 2 }); }

    renderer.draw(pal.paper, [
      { data: L.ground, depthTest: true, depthWrite: false },
      { data: L.solid, depthTest: true, depthWrite: true, offset: true },
      { data: L.edge, depthTest: true, depthWrite: true },
      { data: L.glass, depthTest: true, depthWrite: false, blend: true },
      { data: L.glassEdge, depthTest: true, depthWrite: false, blend: true },
      { data: L.over, depthTest: false, depthWrite: false, blend: true },
    ]);
    place(lab);
  }

  // 누른 자리의 항목. 작은 기물과 표지는 화면에서 14px 안이면 고른다.
  function pickAt(x, y) {
    const id = pick(scene.list, rayAt(cam, x, y, W, H)), hit = itemOf(st.model, id);
    if (hit && (hit.shape === 'box' || hit.shape === 'marker' || hit.on)) return id;
    let near = null;
    for (const it of scene.list) {
      if (it.shape !== 'box' && it.shape !== 'marker') continue;
      const s = project(cam, mid(boundsOf(partsOf(it))), W, H), d = Math.hypot(s[0] - x, s[1] - y);
      if (d <= 14 && (!near || d < near.d)) near = { d, id: it.id };
    }
    return near ? near.id : id;
  }
  function setTop(v) { st.top = v; topBtn.setAttribute('aria-pressed', String(v)); }
  function zoom(f) {
    if (!scene || !W) return;
    const max = fitCamera(cam, scene.whole, W / H, 1.32, 7).span * 3;
    anim = null; cam = { ...cam, span: Math.max(2.5, Math.min(max, cam.span * f)) };
    invalidate();
  }
  function turn(daz, del) {
    anim = null; cam = { ...cam, az: cam.az + daz, el: Math.max(EL_MIN, Math.min(EL_MAX, cam.el + del)) };
    setTop(false); invalidate();
  }
  function act(name) {
    if (!scene) return;
    if (name === 'in') zoom(0.8);
    else if (name === 'out') zoom(1.25);
    else { setTop(name === 'top' ? !st.top : false); frameTo(scene.focus, { angles: homeAngles() }); }
  }
  function setCm(cm) {
    st.cm = cm;
    for (const b of scale.querySelectorAll('[data-cm]')) b.setAttribute('aria-pressed', String(Number(b.dataset.cm) === cm));
    scaleNote.textContent = `사람 ${PERSON_CM}cm = 약 ${(PERSON_CM / cm).toFixed(1)}규빗 · 길이는 두 환산의 범위로 적습니다`;
    if (st.model) { buildScene(); invalidate(); }
  }
  setCm(st.cm);
  canvas.addEventListener('pointerdown', e => { if (e.button) return; drag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false }; canvas.setPointerCapture?.(e.pointerId); });
  canvas.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < 5) return;
    drag.moved = true; drag.x = e.clientX; drag.y = e.clientY;
    turn(-dx * 0.008, dy * 0.006);
  });
  const release = e => {
    if (!drag || e.pointerId !== drag.id) return;
    const tap = !drag.moved && e.type === 'pointerup';
    drag = null;
    if (tap && scene) { const r = canvas.getBoundingClientRect(); select(pickAt(e.clientX - r.left, e.clientY - r.top)); }
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  canvas.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.exp(e.deltaY * 0.0015)); }, { passive: false });
  canvas.addEventListener('keydown', e => {
    const k = e.key;
    if (k === 'ArrowLeft') turn(0.12, 0); else if (k === 'ArrowRight') turn(-0.12, 0);
    else if (k === 'ArrowUp') turn(0, 0.08); else if (k === 'ArrowDown') turn(0, -0.08);
    else if (k === '+' || k === '=') zoom(0.8); else if (k === '-' || k === '_') zoom(1.25);
    else if (k === '0' || k === 'Home') act('reset'); else return;
    e.preventDefault();
  });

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
  function select(id, dim = -1, quiet = false, first = false) {
    const item = itemOf(st.model, id);
    st.sel = item ? item.id : null; st.dim = item ? dim : -1;
    renderCard(); syncChips(); restage(first);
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
    else if (t.dataset.act) act(t.dataset.act);
    else if (t.dataset.cm) setCm(Number(t.dataset.cm));
  });

  const view = {
    show(model, itemId, { dim = -1, focus = false } = {}) {
      const first = st.model !== model || !st.shown;
      if (st.model !== model) {
        st.model = model; renderStatic();
        for (const e of pool.values()) e.el.remove();
        pool.clear();
        canvas.setAttribute('aria-label', `${model.title} 모형. 방향키로 돌리고 +와 -로 확대·축소합니다. 항목은 아래 목록에서 고릅니다.`);
      }
      st.shown = true;
      ensureGL();
      if (renderer) measure();
      select(itemId, dim, true, first);
      if (focus) title.focus({ preventScroll: true });
    },
    hide() { st.shown = false; anim = null; if (raf) { cancelAnimationFrame(raf); raf = 0; } },
    get state() {
      return { model: st.model?.id || null, sel: st.sel, dim: st.dim, shown: st.shown, gl: !!renderer, cm: st.cm, top: st.top, frames,
        idle: !raf && !anim, cam: { az: cam.az, el: cam.el, span: cam.span } };
    },
    // 검사용: 항목 한가운데의 화면 좌표, 방금 그린 화면에서 바탕과 다른 픽셀 수
    screenOf(id) {
      const bx = solidBox(itemOf(st.model, id) || {});
      if (!bx || !W) return null;
      const s = project(cam, mid(bx), W, H), r = canvas.getBoundingClientRect();
      return { x: r.left + s[0], y: r.top + s[1] };
    },
    pixels() {
      if (!renderer) return null;
      draw();
      const { w, h: hh, data } = renderer.read();
      let drawn = 0;
      for (let i = 0; i < data.length; i += 4) if (Math.abs(data[i] - data[0]) + Math.abs(data[i + 1] - data[1]) + Math.abs(data[i + 2] - data[2]) > 24) drawn++;
      return { w, h: hh, drawn };
    },
  };
  window.__m3d = view;
  return view;
}
