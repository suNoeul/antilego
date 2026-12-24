// 여정의 "읽는 순서"를 지도 위에 얹는다 (Spike 14). 기본 지도 코드(map.js, terrain.js)는 고치지 않는다.
// 지도 위에 따로 놓은 층 하나에 번호 표시와 점선 호를 그리고, 좌표는 지금 보이는 지도에서 구한다:
// 간단 지도는 app.state.render.project, 지형 지도는 app.terrain.map.project.
// 선은 장면을 읽는 순서일 뿐 실제 경로가 아니다. 위치가 확정되지 않은 장면(map: none)은 그리지 않는다.
const SVG = 'http://www.w3.org/2000/svg';
const AREA_NOTE = '넓은 곳의 이름입니다. 지도의 표시는 대표 위치입니다.';

// [1,4,5,6] → "1·4–6"
export function numbersText(list) {
  const out = [];
  for (let i = 0; i < list.length; i++) {
    let k = i;
    while (k + 1 < list.length && list[k + 1] === list[k] + 1) k++;
    out.push(k - i >= 2 ? `${list[i]}–${list[k]}` : list.slice(i, k + 1).join('·'));
    i = k;
  }
  return out.join('·');
}

// 여정 → 지도에 올릴 곳(stops)과 그 사이의 순서 선(legs). DOM 을 만지지 않는다.
// 같은 곳을 여러 번 지나면 표시 하나에 번호를 모은다. 선은 지도에 올라간 장면끼리만 잇는다.
export function buildView(journey, places) {
  const stops = [], legs = [], seen = new Map();
  let last = -1;
  journey.scenes.forEach((s, n) => {
    const p = places[s.place];
    if (s.map === 'none' || !p || !Number.isFinite(p.lon) || !Number.isFinite(p.lat)) return;
    let k = stops.findIndex(x => x.place === s.place);
    if (k < 0) { k = stops.length; stops.push({ place: s.place, lon: p.lon, lat: p.lat, name: s.name, area: false, scenes: [] }); }
    stops[k].scenes.push(n);
    if (s.map === 'area') stops[k].area = true;
    if (last >= 0 && last !== k) {
      const key = `${last}>${k}`, times = (seen.get(key) || 0) + 1;
      seen.set(key, times);
      legs.push({ from: last, to: k, at: n, bend: 1 + (times - 1) * .7 });
    }
    last = k;
  });
  for (const s of stops) s.text = numbersText(s.scenes.map(n => n + 1));
  return { stops, legs };
}

const textWidth = (text, wide, narrow) => [...text].reduce((a, ch) => a + (ch.charCodeAt(0) > 0x2e7f ? wide : narrow), 0);
const hit = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
const r1 = v => Math.round(v * 10) / 10;

export function attach(app, lab, J) {
  const host = app.$('map-wrap'), baseMap = app.$('map');
  if (!host || !baseMap) return;
  const safe = fn => (...args) => { try { return fn(...args); } catch (e) { console.warn('[lab] journey map', e); } };
  let view = null, raf = 0, bound = null;

  const projector = () => {
    if (app.terrainActive()) {
      const m = app.terrain.map;
      return (lon, lat) => { const p = m.project([lon, lat]); return [p.x, p.y]; };
    }
    return app.state.render?.project || null;
  };
  const schedule = () => { if (view && !raf) raf = requestAnimationFrame(safe(draw)); };
  // 지형 지도는 움직일 때마다 render 를 낸다. 간단 지도는 다시 그릴 때마다 SVG 를 비우고 채운다.
  function bind() {
    const m = app.terrainActive() ? app.terrain.map : null;
    if (m === bound) return;
    unbind();
    if (m) { m.on('render', schedule); bound = m; }
  }
  function unbind() { try { bound?.off('render', schedule); } catch { /* 이미 사라진 지도 */ } bound = null; }
  const watcher = new MutationObserver(schedule);

  function start(a) {
    end();
    const data = buildView(a.j, app.state.places);
    const layer = document.createElement('div');
    layer.className = 'journey-layer'; layer.setAttribute('aria-hidden', 'true');
    const lines = document.createElementNS(SVG, 'svg'); lines.setAttribute('class', 'journey-lines');
    const path = cls => { const p = document.createElementNS(SVG, 'path'); p.setAttribute('class', cls); lines.append(p); return p; };
    for (const leg of data.legs) { leg.line = path('journey-leg'); leg.arrow = path('journey-arrow'); }
    layer.append(lines);
    for (const s of data.stops) {
      s.w = Math.max(18, Math.round(textWidth(s.text, 9, 6.4) + 10));
      s.lw = Math.round(textWidth(s.name, 11.4, 6.6) + 10);
      s.mark = document.createElement('button');
      s.mark.type = 'button'; s.mark.tabIndex = -1; s.mark.className = 'journey-mark';
      s.mark.dataset.place = s.place; s.mark.textContent = s.text; s.mark.style.width = s.w + 'px';
      s.mark.title = `${s.name} · 장면 ${s.text}`;
      s.mark.addEventListener('click', safe(() => {
        const cur = J.active?.i ?? -1;
        J.api?.open(s.scenes.find(n => n > cur) ?? s.scenes[0]);
      }));
      s.label = document.createElement('span'); s.label.className = 'journey-label'; s.label.textContent = s.name;
      layer.append(s.mark, s.label);
    }
    const badge = document.createElement('span');
    badge.className = 'journey-badge'; badge.textContent = '선은 읽는 순서 · 실제 경로 아님';
    host.append(layer, badge);
    a.parts.limit.textContent = `주요 장면 ${a.j.scenes.length}개 · 선은 읽는 순서입니다. 실제 경로가 아닙니다.`;
    view = { ...data, layer, badge };
    watcher.observe(baseMap, { childList: true });
    bind();
    schedule();
  }

  function end() {
    if (!view) return;
    cancelAnimationFrame(raf); raf = 0;
    watcher.disconnect(); unbind();
    view.layer.remove(); view.badge.remove();
    view = null;
  }

  function draw() {
    raf = 0;
    const a = J.active;
    if (!a || !view) return;
    bind();
    const P = projector(), W = host.clientWidth, H = host.clientHeight;
    if (!P || !W || !H || !app.state.open) { view.layer.hidden = true; return; }
    view.layer.hidden = false;
    const cur = a.i, scene = a.j.scenes[cur];
    const pts = view.stops.map(s => P(s.lon, s.lat));
    const curStop = scene.map === 'none' ? -1 : view.stops.findIndex(s => s.place === scene.place);

    for (const leg of view.legs) {
      const A = pts[leg.from], B = pts[leg.to];
      const dx = B[0] - A[0], dy = B[1] - A[1], d = Math.hypot(dx, dy);
      const near = p => p[0] > -W && p[0] < 2 * W && p[1] > -H && p[1] < 2 * H;
      const ok = Number.isFinite(d) && d > 26 && (near(A) || near(B)), state = cur >= leg.at ? ' is-passed' : '';
      leg.line.setAttribute('class', 'journey-leg' + state);
      leg.arrow.setAttribute('class', 'journey-arrow' + state);
      leg.line.style.display = ok ? '' : 'none';
      leg.arrow.style.display = ok && d > 64 ? '' : 'none';
      if (!ok) continue;
      // 완만한 호. 언제나 진행 방향의 왼쪽으로 휘어 가는 선과 오는 선이 겹치지 않는다.
      const ux = dx / d, uy = dy / d, bend = Math.min(46, Math.max(7, d * .16)) * leg.bend;
      const cx = (A[0] + B[0]) / 2 + uy * bend, cy = (A[1] + B[1]) / 2 - ux * bend;
      const trim = p => { const l = Math.hypot(cx - p[0], cy - p[1]) || 1; return [p[0] + (cx - p[0]) / l * 12, p[1] + (cy - p[1]) / l * 12]; };
      const S = trim(A), E = trim(B);
      leg.line.setAttribute('d', `M${r1(S[0])} ${r1(S[1])}Q${r1(cx)} ${r1(cy)} ${r1(E[0])} ${r1(E[1])}`);
      const qx = .25 * S[0] + .5 * cx + .25 * E[0], qy = .25 * S[1] + .5 * cy + .25 * E[1];
      leg.arrow.setAttribute('d', `M${r1(qx - ux * 4 - uy * 3.6)} ${r1(qy - uy * 4 + ux * 3.6)}L${r1(qx + ux * 4)} ${r1(qy + uy * 4)}L${r1(qx - ux * 4 + uy * 3.6)} ${r1(qy - uy * 4 - ux * 3.6)}`);
    }

    // 표시 → 이름표. 이름표는 표시 둘레의 빈 자리에 놓고, 자리가 없으면 숨긴다(지금 장면은 남긴다).
    const boxes = [[W - 196, H - 36, W, H], [0, 0, 150, 26]], marks = [];
    view.stops.forEach((s, k) => {
      let [x, y] = pts[k];
      s.on = Number.isFinite(x) && Number.isFinite(y) && x > -20 && x < W + 20 && y > -20 && y < H + 20;
      s.mark.style.display = s.on ? '' : 'none';
      if (!s.on) { s.label.style.display = 'none'; return; }
      // 아주 가까운 두 곳(소라와 마하네단)은 번호가 겹치지 않게 뒤의 것을 옆으로 조금 민다. 선은 제자리를 잇는다.
      const box = () => [x - s.w / 2 - 1, y - 10, x + s.w / 2 + 1, y + 10];
      for (let i = 0, o; i < 3 && (o = marks.find(m => hit(m, box()))); i++) x = o[2] + s.w / 2 + 2;
      pts[k] = [x, y];
      marks.push(box());
      s.mark.style.transform = `translate(${r1(x - s.w / 2)}px, ${r1(y - 9)}px)`;
      s.mark.className = 'journey-mark' + (k === curStop ? ' is-current' : s.scenes.some(n => n < cur) ? ' is-passed' : '')
        + (s.area ? ' is-area' : '');
      boxes.push([x - s.w / 2 - 2, y - 11, x + s.w / 2 + 2, y + 11]);
    });
    const order = view.stops.map((_, k) => k).sort((p, q) => (q === curStop) - (p === curStop));
    for (const k of order) {
      const s = view.stops[k];
      if (!s.on) continue;
      const [x, y] = pts[k], h = 16, gap = s.w / 2 + 4;
      const cands = [[x + gap, y - h / 2], [x - gap - s.lw, y - h / 2], [x - s.lw / 2, y + 12], [x - s.lw / 2, y - 12 - h]]
        .map(([l, t]) => [l, t, l + s.lw, t + h]);
      const inside = b => b[0] >= 2 && b[1] >= 2 && b[2] <= W - 2 && b[3] <= H - 2;
      const pick = cands.find(b => inside(b) && !boxes.some(o => hit(o, b))) || (k === curStop ? cands.find(inside) : null);
      s.label.style.display = pick ? '' : 'none';
      if (!pick) continue;
      boxes.push(pick);
      s.label.style.transform = `translate(${r1(pick[0])}px, ${r1(pick[1])}px)`;
      s.label.className = 'journey-label' + (k === curStop ? ' is-current' : '');
    }
  }

  J.hooks = {
    start: safe(start), end: safe(end), render: schedule, arrive: schedule,
    note: s => s.map === 'none' ? J.WHY[s.why] || J.WHY.uncertain : s.map === 'area' ? AREA_NOTE : '',
  };
  lab.on('terrain', () => { if (view) { bind(); schedule(); } });
  if (J.active) { start(J.active); J.api?.render(); }
}
