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
  // 지형 지도의 장면 사이 이동(flyTerrain)은 실제 지형 타일로 검사하기 전이라 기본은 꺼 둔다 (spikes/14-journeys/HANDOFF.md 1번).
  // 주소에 &journeyfly=1 을 붙이면 켜진다. 꺼져 있으면 지형 지도는 기본 동작(선택한 지명이 화면 밖일 때만 이동)을 따른다.
  const TERRAIN_FLIGHT = new URLSearchParams(location.search).get('journeyfly') === '1';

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
    stopCam(); cam.from = null;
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
      s.on = Number.isFinite(x) && Number.isFinite(y) && x >= 0 && x <= W && y >= 0 && y <= H;
      s.mark.style.display = s.on ? '' : 'none';
      if (!s.on) { s.label.style.display = 'none'; return; }
      // 가장자리에 걸친 표시는 잘리지 않게 안쪽으로 당긴다(표시 크기의 절반 이내). 선은 제자리를 잇는다.
      const edge = s.area ? 9 : 4, half = s.w / 2 + edge;
      x = Math.max(half, Math.min(W - half, x)); y = Math.max(9 + edge, Math.min(H - 9 - edge, y));
      // 아주 가까운 곳들(소라·마하네단·소렉 골짜기)은 번호가 겹치지 않게 뒤의 것을 바로 옆이나 위아래의 빈 자리로 조금 민다.
      const box = (cx = x, cy = y) => [cx - s.w / 2 - 1, cy - 10, cx + s.w / 2 + 1, cy + 10];
      const free = (cx, cy) => cx >= half && cx <= W - half && cy >= 9 + edge && cy <= H - 9 - edge && !marks.some(m => hit(m, box(cx, cy)));
      const o = marks.find(m => hit(m, box()));
      if (o) {
        const r = o[2] + s.w / 2 + 2, l = o[0] - s.w / 2 - 2, d = o[3] + 11, u = o[1] - 11;
        [x, y] = [[r, y], [l, y], [x, d], [x, u], [r, d], [l, d], [r, u], [l, u]].find(([cx, cy]) => free(cx, cy)) || [x, y];
      }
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

  // --- 카메라: 장면이 바뀌면 앞 장면·지금 장면·다음 장면이 함께 보이게 옮긴다 ---
  // 지형 지도는 app.terrain.map 의 flyTo 로 지형 위를 지나가고, 간단 지도는 app.state.view 를 조금씩 바꿔 다시 그린다.
  // prefers-reduced-motion 이면 둘 다 바로 옮긴다.
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const chapterKey = () => `${app.state.book}.${app.state.ch}`;
  const cam = J.cam = { moving: false, raf: 0, from: null };
  function stopCam() { cancelAnimationFrame(cam.raf); cam.raf = 0; cam.moving = false; }

  // 함께 보일 곳: 지금 장면의 곳(지도에 없으면 건너뜀)과, 앞뒤로 가장 가까운 다른 곳.
  function around(a) {
    const stopOf = n => view.stops.find(s => s.scenes.includes(n));
    const cur = stopOf(a.i), out = cur ? [cur] : [];
    for (const d of [-1, 1]) {
      for (let n = a.i + d; n >= 0 && n < a.j.scenes.length; n += d) {
        const s = stopOf(n);
        if (s && s !== cur) { if (!out.includes(s)) out.push(s); break; }
      }
    }
    return out;
  }

  // 장면을 떠나기 직전의 시점을 적어 둔다. 장이 바뀌면 기본 코드가 시점을 그 장의 범위로 되돌리므로,
  // 도착했을 때 이 시점으로 돌려놓은 뒤에 움직여야 이동이 끊기지 않는다.
  function leave() {
    stopCam(); cam.from = null;
    if (!view) return;
    if (app.terrainActive()) {
      const m = app.terrain.map;
      cam.from = { terrain: true, chapter: chapterKey(), center: m.getCenter(), zoom: m.getZoom(), pitch: m.getPitch(), bearing: m.getBearing() };
    } else if (app.state.render) {
      const r = app.state.render, o = r.project(30, 30), e = r.project(31, 31), ax = e[0] - o[0], ay = e[1] - o[1];
      cam.from = { chapter: chapterKey(), view: { ...app.state.view }, W: r.W, H: r.H,
        lon: 30 + (r.W / 2 - o[0]) / ax, lat: 30 + (r.H / 2 - o[1]) / ay, scale: Math.abs(ay) };
    }
  }

  function frame(from, instant) {
    const a = J.active;
    if (!a || !view || !app.state.open) return;
    const pts = around(a);
    if (!pts.length) return;
    if (!app.terrainActive()) moveSimple(pts, from, instant);
    else if (TERRAIN_FLIGHT) flyTerrain(pts, from, instant);
  }

  function flyTerrain(pts, from, instant) {
    const m = app.terrain.map, w = host.clientWidth, h = host.clientHeight;
    m.stop();
    const kept = from?.terrain ? from : { pitch: m.getPitch(), bearing: m.getBearing() };
    if (from?.terrain && from.chapter !== chapterKey()) m.jumpTo({ center: from.center, zoom: from.zoom, pitch: from.pitch, bearing: from.bearing });
    const lons = pts.map(p => p.lon), lats = pts.map(p => p.lat);
    const to = m.cameraForBounds([[Math.min(...lons), Math.min(...lats)], [Math.max(...lons), Math.max(...lats)]], {
      padding: { top: Math.min(56, h * .2), bottom: Math.min(72, h * .25), left: Math.min(64, w * .16), right: Math.min(64, w * .16) },
      maxZoom: 9.6, bearing: kept.bearing });
    if (!to) return;
    const c = m.project(to.center), far = Math.hypot(c.x - w / 2, c.y - h / 2), dz = Math.abs(to.zoom - m.getZoom());
    const next = { center: to.center, zoom: to.zoom, pitch: kept.pitch, bearing: kept.bearing };
    if (instant || reduced()) m.jumpTo(next);
    else if (far > 2 || dz > .02) m.flyTo({ ...next, duration: Math.max(700, Math.min(2600, 500 + far * 1.1 + dz * 350)) });
  }

  function moveSimple(pts, from, instant) {
    app.fitFocus(false);                       // 기본 코드의 이동을 끝낸다.
    const r = app.state.render;
    if (!r) return;
    const v0 = r.view, W = r.W, H = r.H;
    const F = (lon, lat) => { const [x, y] = r.project(lon, lat); return [(x - v0.px) / v0.z, (y - v0.py) / v0.z]; };
    // 여백: 넉넉하게 잡아 보고, 그러면 이 장의 지도 범위(배율 1)에 다 담기지 않을 때는 표시가 잘리지 않을 만큼만 둔다.
    const roomy = [Math.min(64, W * .18), Math.min(44, H * .2), Math.min(58, H * .26)], tight = [Math.min(14, W * .05), Math.min(14, H * .06), Math.min(40, H * .18)];
    const set = pts.map(p => F(p.lon, p.lat));
    let target = null, dropped = false;
    while (!target) {
      const xs = set.map(p => p[0]), ys = set.map(p => p[1]);
      const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
      const fitIn = ([padX, top, bottom]) => Math.min((W - 2 * padX) / Math.max(1e-6, x1 - x0), (H - top - bottom) / Math.max(1e-6, y1 - y0));
      const pad = fitIn(roomy) >= 1 ? roomy : tight, fit = fitIn(pad), [, top, bottom] = pad;
      if (fit >= 1 || set.length === 1) {
        // 하나라도 뺐으면 더 확대하지 않는다. 가장 넓게 보이는 배율 1 에서 남은 곳을 가운데에 둔다.
        const z = dropped ? 1 : Math.max(1, Math.min(2.5, fit));
        target = { z, px: W / 2 - z * (x0 + x1) / 2, py: top + (H - top - bottom) / 2 - z * (y0 + y1) / 2 };
      } else {
        // 이 장의 지도 범위에 다 담을 수 없으면 지금 장면에서 가장 먼 곳부터 뺀다.
        const d = k => Math.hypot(set[k][0] - set[0][0], set[k][1] - set[0][1]);
        let out = 1;
        for (let k = 2; k < set.length; k++) if (d(k) > d(out)) out = k;
        set.splice(out, 1); dropped = true;
      }
    }
    let begin = null;
    if (from && !from.terrain && !instant && !reduced()) {
      if (from.chapter === chapterKey() && from.W === W && from.H === H) begin = from.view;
      else {
        // 다른 장의 지도는 범위가 다르다. 떠나기 전 화면의 한가운데와 축척을 새 지도에서 다시 구한다.
        const z = Math.max(1, Math.min(8, from.scale / Math.abs(F(30, 31)[1] - F(30, 30)[1]))), c = F(from.lon, from.lat);
        begin = { z, px: W / 2 - z * c[0], py: H / 2 - z * c[1] };
      }
    }
    const put = v => { app.state.view = v; app.drawMap(); };
    if (!begin) { put(target); return; }
    const mid = v => [(W / 2 - v.px) / v.z, (H / 2 - v.py) / v.z], A = mid(begin), B = mid(target);
    const span = Math.hypot(B[0] - A[0], B[1] - A[1]) * Math.min(begin.z, target.z), ratio = Math.log(target.z / begin.z);
    if (span < 1 && Math.abs(ratio) < .01) { put(target); return; }
    const t0 = performance.now(), dur = Math.max(450, Math.min(1100, 380 + span * .5 + Math.abs(ratio) * 300));
    cam.moving = true;
    put(begin);
    const tick = safe(now => {
      const t = Math.min(1, (now - t0) / dur), k = t < .5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2;
      const z = begin.z * Math.exp(ratio * k), x = A[0] + (B[0] - A[0]) * k, y = A[1] + (B[1] - A[1]) * k;
      put({ z, px: W / 2 - z * x, py: H / 2 - z * y });
      if (t < 1) cam.raf = requestAnimationFrame(tick); else stopCam();
    });
    cam.raf = requestAnimationFrame(tick);
  }
  // 지도를 직접 움직이기 시작하면 간단 지도의 이동을 멈춘다(지형 지도는 MapLibre 가 스스로 멈춘다).
  for (const type of ['pointerdown', 'wheel']) host.addEventListener(type, () => { if (cam.moving) stopCam(); }, { capture: true, passive: true });

  J.hooks = {
    start: safe(start), end: safe(end), render: schedule, leave: safe(leave),
    arrive: safe(() => { schedule(); const from = cam.from; cam.from = null; frame(from, false); }),
    note: s => s.map === 'none' ? J.WHY[s.why] || J.WHY.uncertain : s.map === 'area' ? AREA_NOTE : '',
  };
  lab.on('terrain', safe(() => { if (view) { bind(); schedule(); if (app.terrainActive()) frame(null, true); } }));
  if (J.active) { start(J.active); J.api?.render(); frame(null, true); }
}
