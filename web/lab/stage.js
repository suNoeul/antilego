// Spike 13 (A1): 지도 무대. 주소에 ?lab=stage 가 있을 때만 불러온다.
// 패널의 지형 지도를 화면 대부분으로 잠깐 키워 보고, 닫으면 읽던 자리(스크롤·선택한 지명·지도 시점)로 돌아온다.
// 패널의 MapLibre 지도(#terrain-map)를 그대로 옮겨 쓰므로 두 번째 GPU 컨텍스트나 타일 캐시를 만들지 않는다.
// 지형을 쓸 수 없으면(?map=simple, 지형 실패) 여는 버튼을 조용히 숨긴다.
const TILT = 60;        // 무대를 열 때의 기울기
const WIDE_TILT = 45;   // 지중해 전체 같은 광역 장면의 기울기. 60°로 눕히면 화면 위쪽 3분의 1이 자료 범위 밖이 된다.
const WIDE_ZOOM = 5.5;  // 이보다 작은 배율이면 광역 장면으로 본다
const MAX_TILT = 78;    // 무대에서만 허용하는 최대 기울기(패널은 55°). 더 눕히면 땅보다 하늘이 많아진다.
const NOTE = '현대 지형 참고 · 고대 지형 복원 아님';
const PANEL_LOOK = { exaggeration: 1, relief: 'calm', tint: false, sky: false, mask: false };   // 패널 지도의 보기. 무대를 닫을 때 이 값으로 되돌린다.
// 범례의 눈금(높이 m, 막대 위의 위치 %). 낮은 땅이 잘 보이도록 구간마다 같은 폭을 준다.
const AXIS = [[-400, 0], [0, 25], [500, 50], [1000, 75], [2000, 100]];
const axisAt = m => {
  for (let i = 1; i < AXIS.length; i++) {
    const [a, pa] = AXIS[i - 1], [b, pb] = AXIS[i];
    if (m <= b) return Math.max(0, pa + (m - a) / (b - a) * (pb - pa));
  }
  return 100;
};
const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export async function init(app, lab) {
  const $ = app.$, wrap = $('map-wrap'), node = $('terrain-map'), panel = $('panel');
  const row = wrap?.querySelector('.zoom-ctl');
  if (!row || !node || !panel || typeof HTMLDialogElement !== 'function') return;
  lab.css('stage.css');

  const opener = document.createElement('button');
  opener.id = 'stage-open'; opener.type = 'button'; opener.className = 'zbtn zbtn-txt stage-open';
  opener.textContent = '크게 보기';
  opener.setAttribute('aria-haspopup', 'dialog');
  opener.setAttribute('aria-label', '지도를 크게 보기');
  row.prepend(opener);

  const dialog = document.createElement('dialog');
  dialog.id = 'stage'; dialog.className = 'stage';
  dialog.setAttribute('aria-label', '큰 지도');
  dialog.innerHTML = `
    <header class="stage-head">
      <p id="stage-note" class="stage-note" role="status">${NOTE}</p>
      <button id="stage-close" class="zbtn zbtn-txt" type="button" autofocus>닫기</button>
    </header>
    <div id="stage-map" class="stage-map">
      <div id="stage-legend" class="stage-legend" hidden>
        <div id="stage-legend-tint" class="stage-legend-tint" hidden>
          <span class="stage-legend-bar" aria-hidden="true"></span>
          <span class="stage-legend-n" aria-hidden="true">${AXIS.map(([m], i) => `<i>${String(m).replace('-', '−')}${i === AXIS.length - 1 ? 'm' : ''}</i>`).join('')}</span>
          <span>고도 색 · 회녹색은 해수면보다 낮은 땅</span>
        </div>
        <p id="stage-legend-out" class="stage-legend-out" hidden><i aria-hidden="true"></i>자료 범위 밖 · 땅과 바다를 그리지 않음</p>
      </div>
    </div>
    <footer class="stage-foot">
      <div class="stage-attr">
        <span>지형 © <a href="https://mapterhorn.com/attribution/" target="_blank" rel="noopener noreferrer">Mapterhorn</a> · 해안선·강·호수 Natural Earth</span>
        <details id="stage-src" class="stage-src">
          <summary>원천별 출처</summary>
          <div class="stage-src-body">
            <p>아래 높이 자료를 음영·색·3D로 가공해 보여 줍니다. 전체 목록은 <a href="https://mapterhorn.com/attribution/" target="_blank" rel="noopener noreferrer">Mapterhorn 원천별 출처·라이선스</a>에 있습니다.</p>
            <p><span lang="en">Produced using Copernicus WorldDEM-30 © DLR e.V. 2010–2014 and © Airbus Defence and Space GmbH 2014–2018 provided under COPERNICUS by the European Union and ESA; all rights reserved. Accessed via OpenTopography and AWS Open Data.</span> 법이나 위임에 따라 Copernicus 프로그램을 맡은 기관들은 Copernicus WorldDEM-30의 어떤 사용에 대해서도 책임을 지지 않습니다.</p>
            <p>이스라엘: <span lang="en">ASTER GDEM courtesy of METI and NASA, processed by 4cast LTD using VTbuilder.</span></p>
            <p>이탈리아: TINITALY 1.1 © INGV · © Regione Siciliana · © Regione Autonoma della Sardegna. 키프로스: Cyprus DTM 2019 © 키프로스 토지측량국. 모두 <a href="https://creativecommons.org/licenses/by/4.0/deed.ko" target="_blank" rel="noopener noreferrer">CC BY 4.0</a>.</p>
            <p>코르시카: RGE ALTI®·LiDAR HD © IGN, Licence Ouverte 2.0.</p>
            <p>해안선·강·호수: Natural Earth (Public Domain).</p>
          </div>
        </details>
      </div>
      <div class="stage-ctl" role="group" aria-label="큰 지도 조작">
        <div class="stage-seg" role="group" aria-label="높이 과장">
          <span class="stage-seg-t" aria-hidden="true">높이</span>
          <button class="zbtn zbtn-txt" type="button" data-x="1" aria-pressed="false">1배</button>
          <button class="zbtn zbtn-txt" type="button" data-x="2" aria-pressed="false">2배</button>
          <button class="zbtn zbtn-txt" type="button" data-x="3" aria-pressed="false">3배</button>
        </div>
        <button id="stage-tint" class="zbtn zbtn-txt" type="button" aria-pressed="false">고도 색</button>
        <button id="stage-tilt" class="zbtn zbtn-txt" type="button" aria-pressed="false">기울이기</button>
        <button id="stage-in" class="zbtn" type="button" aria-label="확대">+</button>
        <button id="stage-out" class="zbtn" type="button" aria-label="축소">−</button>
        <button id="stage-left" class="zbtn" type="button" aria-label="왼쪽으로 돌리기">↺</button>
        <button id="stage-right" class="zbtn" type="button" aria-label="오른쪽으로 돌리기">↻</button>
        <button id="stage-reset" class="zbtn zbtn-txt" type="button">처음 구도</button>
      </div>
    </footer>`;
  document.body.append(dialog);
  const part = id => dialog.querySelector('#' + id);
  const holder = part('stage-map');

  let saved = null;      // 열 때 기억한 읽던 자리. null이면 닫힌 상태다.
  let selfNav = false;   // 무대가 스스로 바꾼 선택인지
  // 무대의 보기. 다시 열어도 고른 값을 유지한다(새로 고치면 처음 값).
  const choice = { exaggeration: 2, relief: 'bold', tint: true, sky: true, mask: true };
  const isOpen = () => !!saved;
  const sources = part('stage-src');
  const live = () => (saved && app.terrain === saved.terrain && app.terrainActive() ? saved.terrain : null);

  function sync() {
    const t = live();
    if (!t) return;
    const zoom = t.map.getZoom();
    part('stage-tilt').setAttribute('aria-pressed', String(t.map.getPitch() > 5));
    part('stage-in').disabled = zoom >= t.map.getMaxZoom() - .01;
    part('stage-out').disabled = zoom <= t.map.getMinZoom() + .01;
    // 높이를 과장하면 화면에 밝힌다.
    const x = t.look?.exaggeration || 1, note = NOTE + (x > 1 ? ` · 높이 ${x}배 과장` : '');
    if (part('stage-note').textContent !== note) part('stage-note').textContent = note;
    for (const b of dialog.querySelectorAll('[data-x]')) b.setAttribute('aria-pressed', String(Number(b.dataset.x) === x));
    const tint = !!t.look?.tint;
    part('stage-tint').setAttribute('aria-pressed', String(tint));
    // 자료 범위 밖(중립색으로 가린 곳)이 화면에 들어왔을 때만 무엇인지 밝힌다.
    const out = !!t.look?.mask && !!t.seesOutside?.();
    part('stage-legend-tint').hidden = !tint;
    part('stage-legend-out').hidden = !out;
    part('stage-legend').hidden = !tint && !out;
    if (tint) part('stage-legend').querySelector('.stage-legend-bar').style.background = 'linear-gradient(to right, '
      + t.tintStops().filter(([m, color]) => color[0] === '#' && m <= 2200).map(([m, color]) => `${color} ${axisAt(m).toFixed(1)}%`).join(', ') + ')';
  }

  const tiltOf = map => (map.getZoom() < WIDE_ZOOM ? WIDE_TILT : TILT);
  // 장면 범위를 큰 화면에 다시 맞춘 뒤 기울인다. 움직임 줄이기 설정이면 바로 옮긴다.
  // 고른 지명이 있어도 장면 전체를 보여 준다. 이웃한 산과 성이 함께 보여야 그 자리가 읽힌다(확대는 고른 지명 쪽으로 다가간다).
  // refit=false: 다른 실험 기능이 카메라를 쥐고 있을 때(terrain.holdView). 보던 곳과 방향은 두고 기울이기만 한다.
  function frame(animate = true, refit = true) {
    const t = live();
    if (!t) return;
    if (refit) t.fit(false, { whole: true });
    t.map.easeTo({ pitch: tiltOf(t.map), ...(refit ? { bearing: 0 } : {}), duration: animate && !reducedMotion() ? 500 : 0 });
  }

  // 선택을 바꾸되 방문 기록에 칸을 만들지 않는다. 닫을 때 되돌리기 위해서다.
  function route(sel) {
    const hash = `#${app.state.book}.${app.state.ch}${sel ? '/' + sel : ''}`;
    if (location.hash === hash) return;
    const oldURL = location.href;
    history.replaceState(history.state, '', location.pathname + location.search + hash);
    selfNav = true;
    try { window.dispatchEvent(new HashChangeEvent('hashchange', { oldURL, newURL: location.href })); }
    finally { selfNav = false; }
  }

  function open() {
    if (saved || !app.terrainActive() || !app.state.open) return false;
    const terrain = app.terrain, map = terrain.map;
    map.stop();
    const c = map.getCenter();
    saved = { terrain, book: app.state.book, ch: app.state.ch, sel: app.state.sel || null,
      x: window.scrollX, y: window.scrollY, panelY: panel.scrollTop,
      camera: { center: [c.lng, c.lat], zoom: map.getZoom(), pitch: map.getPitch(), bearing: map.getBearing() },
      maxPitch: map.getMaxPitch(),
      focus: document.activeElement, mark: document.createComment('stage') };
    node.before(saved.mark);
    holder.append(node);
    dialog.showModal();
    terrain.resize();
    terrain.setLook?.(choice);
    map.setMaxPitch(MAX_TILT);
    map.on('moveend', sync);
    frame(true, !terrain.viewHeld);
    sync();
    return true;
  }

  // restore=false: 무대가 열린 동안 장이 바뀌었을 때. 읽던 자리가 달라졌으므로 되돌리지 않는다.
  function close({ restore = true } = {}) {
    const s = saved;
    if (!s) return false;
    const t = live();
    saved = null;
    sources.open = false;
    if (t) { t.map.off('moveend', sync); t.map.stop(); t.setLook?.(PANEL_LOOK); }
    s.mark.replaceWith(node);
    if (dialog.open) dialog.close();
    if (restore && app.state.book === s.book && app.state.ch === s.ch) {
      if ((app.state.sel || null) !== s.sel) route(s.sel);
      if (t) { t.resize(); t.map.stop(); t.map.jumpTo(s.camera); }
      panel.scrollTop = s.panelY;
      window.scrollTo(s.x, s.y);
    } else if (t) { t.resize(); if (!t.viewHeld) t.fit(false); }
    if (t) t.map.setMaxPitch(s.maxPitch);   // 시점을 되돌린 뒤에 낮춘다. 먼저 낮추면 MapLibre가 기울기를 고쳐 잡는다.
    const back = [s.focus, opener, $('map-mode'), $('btn-map')]
      .find(el => el?.isConnected && el.getClientRects?.().length && !el.closest('[inert]'));
    back?.focus({ preventScroll: true });
    return true;
  }

  // Esc는 맨 위에 열린 것부터 닫는다. 출처 창이 열려 있으면 그것만, 아니면 무대를 닫는다.
  function dismiss() {
    if (!sources.open) { close(); return; }
    sources.open = false;
    sources.querySelector('summary').focus();
  }

  opener.addEventListener('click', () => open());
  part('stage-close').addEventListener('click', () => close());
  const ease = change => {
    const t = live();
    if (t) t.map.easeTo({ ...change(t.map), duration: reducedMotion() ? 0 : 350 });
  };
  part('stage-tilt').addEventListener('click', () => ease(map => ({ pitch: map.getPitch() > 5 ? 0 : tiltOf(map) })));
  part('stage-left').addEventListener('click', () => ease(map => ({ bearing: map.getBearing() - 30 })));
  part('stage-right').addEventListener('click', () => ease(map => ({ bearing: map.getBearing() + 30 })));
  part('stage-in').addEventListener('click', () => live()?.zoom(.7));
  part('stage-out').addEventListener('click', () => live()?.zoom(-.7));
  part('stage-reset').addEventListener('click', () => frame());
  part('stage-tint').addEventListener('click', () => {
    choice.tint = !choice.tint;
    live()?.setLook?.(choice);
    sync();
  });
  for (const b of dialog.querySelectorAll('[data-x]')) b.addEventListener('click', () => {
    choice.exaggeration = Number(b.dataset.x);
    live()?.setLook?.(choice);
    sync();
  });
  dialog.addEventListener('click', e => {
    if (e.target === dialog) { close(); return; }             // 무대 바깥(어두운 배경)을 누르면 닫는다
    const label = e.target.closest?.('.terrain-label[data-place]');
    if (!label || !saved) return;
    e.stopPropagation(); e.preventDefault();                  // 지명 선택이 방문 기록을 늘리지 않게 가로챈다
    route(label.dataset.place);
  }, true);
  // Esc는 무대(또는 그 안의 출처 창)만 닫는다. 뒤에 있는 패널·성경 찾기 단축키로 새지 않게 한다.
  document.addEventListener('keydown', e => {
    if (!saved) return;
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); dismiss(); }
    else if (!dialog.contains(e.target)) e.stopPropagation();
  }, true);
  dialog.addEventListener('keydown', e => e.stopPropagation());
  dialog.addEventListener('cancel', e => { e.preventDefault(); dismiss(); });
  dialog.addEventListener('close', () => { if (saved) close(); });
  lab.on('apply', detail => {
    if (!saved || selfNav) return;
    if (detail.book !== saved.book || detail.ch !== saved.ch) close({ restore: false });
    else saved.sel = detail.sel || null;                      // 밖에서 바뀐 선택(뒤로 가기 등)은 새 기준이다
  });
  // 지형이 꺼지거나 실패하면 무대를 닫고 간단 지도로 돌아간다.
  new MutationObserver(() => { if (saved && !live()) close(); })
    .observe(wrap, { attributes: true, attributeFilter: ['class'] });

  window.__antilegoStage = { open, close, isOpen, frame };
}
