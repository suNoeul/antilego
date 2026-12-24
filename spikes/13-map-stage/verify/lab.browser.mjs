// 지도 무대(?lab=stage) 브라우저 검사. 외부망 없이 돈다.
// 무대 열기와 닫기, 읽던 자리 복귀, 키보드, 모바일 폭, 지형을 못 쓸 때 조용히 숨는지를 본다.
import { connect, evalJs, sleep, clickSel, metrics, key, ORIGIN, colorsAt, nearColor, preset, settle as settleMap } from './stage-driver.mjs';
const c = await connect(), failures = []; let count = 0;
const js = code => evalJs(c, code);
const check = (value, label) => { count++; console.log(`${value ? 'PASS' : 'FAIL'} | ${label}`); if (!value) failures.push(label); };
const until = async (expr, tries = 300) => {
  for (let i = 0; i < tries; i++) { if (await js(`return !!(${expr})`)) return true; await sleep(70); }
  return false;
};
const goto = async (path, chapter) => {
  await c.send('Page.navigate', { url: 'about:blank' }); await sleep(100);
  await c.send('Page.navigate', { url: ORIGIN + path });
  if (!await until(`window.__antilego?.state.data?.chapter === ${chapter}`)) throw new Error('Timeout: ' + path);
};
const settle = async () => { const ok = await settleMap(c); if (!ok) console.log('WARN | 30초가 지나도 지도가 다 그려지지 않음'); return ok; };
const view = () => js(`const m = __antilego.terrain.map, p = m.getCenter();
  return { cam: [p.lng, p.lat, m.getZoom(), m.getPitch(), m.getBearing()], y: scrollY, panelY: document.getElementById('panel').scrollTop,
    hash: location.hash, sel: __antilego.state.sel || null, len: history.length }`);
const same = (a, b) => a.cam.every((v, i) => Math.abs(v - b.cam[i]) < 1e-6) && a.y === b.y && a.panelY === b.panelY
  && a.hash === b.hash && a.sel === b.sel && a.len === b.len;
const stage = () => js(`const d = document.getElementById('stage'), m = document.getElementById('terrain-map');
  if (!d) return null; const r = d.getBoundingClientRect();
  return { open: d.open, rect: [r.left, r.top, r.width, r.height], inside: d.contains(m), focusIn: d.contains(document.activeElement),
    focus: document.activeElement?.id || document.activeElement?.tagName, note: document.getElementById('stage-note')?.textContent || '',
    home: m.parentElement?.id === 'map-wrap' && m.previousElementSibling?.id === 'map' && m.nextElementSibling?.id === 'era-badge' }`);
try {
  // 1) 표시가 없으면 무대의 흔적이 없다.
  await metrics(c, { width: 1280, height: 640 });
  await goto('/#Judg.13', 13);
  await js('__antilego.setPanel(true)');
  const webgl = await until('__antilego.terrainActive()');
  check(await js('return !document.getElementById("stage-open") && !document.getElementById("stage") && !window.__antilegoStage'),
    '표시가 없으면 무대 버튼·무대가 없음');
  check(!c.events.some(e => e.method === 'Network.requestWillBeSent' && /\/lab(\.js|\/)/.test(e.params.request.url)),
    '표시가 없으면 lab 파일을 요청하지 않음');

  if (!webgl) {
    // WebGL을 쓸 수 없는 환경: 지형이 뜨지 않으므로 무대 버튼이 조용히 숨는 것만 확인한다.
    console.log('SKIP | 이 환경에서는 지형 지도(WebGL)가 뜨지 않아 무대 열기 검사를 건너뜁니다.');
    await goto('/?lab=stage#Judg.13', 13);
    await js('__antilego.setPanel(true)'); await sleep(400);
    check(await js('const b = document.getElementById("stage-open"); return !!b && getComputedStyle(b).display === "none" && __antilegoStage.open() === false'),
      '지형이 없으면 무대 버튼을 숨기고 열지 않음');
  } else {
    // 2) 열기와 닫기, 읽던 자리 복귀(데스크톱).
    await goto('/?lab=stage#Judg.13', 13);
    await js('__antilego.setPanel(true)');
    check(await until('__antilego.terrainActive()'), '지형 지도 준비(가짜 타일)');
    check(await js('const b = document.getElementById("stage-open"); return !!b && getComputedStyle(b).display !== "none" && b.closest(".zoom-ctl") && b.getAttribute("aria-haspopup") === "dialog"'),
      '패널 지도에 크게 보기 버튼');
    await js('document.querySelector("#verses .place").click()');
    await until('__antilego.state.sel');
    await settle();
    await js('window.scrollTo(0, 180); __antilego.terrain.map.jumpTo({ center: [35.01, 31.79], zoom: 10.3, pitch: 30, bearing: 20 })');
    await settle();
    const before = await view(), order = () => js('return __antilego.terrain.map.getLayersOrder().join()'), panelOrder = await order();
    check(before.y > 0 && before.sel, `읽던 자리 준비: 스크롤 ${before.y}px, 선택 ${before.sel}`);
    await clickSel(c, '#stage-open');
    await settle();
    let s = await stage();
    check(s?.open && s.inside, '버튼 하나로 무대가 열리고 같은 지도가 무대로 옮겨짐');
    check(s.rect[2] * s.rect[3] >= 1280 * 640 * .85, `무대가 화면 대부분을 씀 (${Math.round(s.rect[2])}×${Math.round(s.rect[3])})`);
    check(s.note.includes('현대 지형 참고 · 고대 지형 복원 아님'), '무대에 "현대 지형 참고 · 고대 지형 복원 아님" 표기');
    check(s.focusIn, `포커스가 무대 안으로 이동 (${s.focus})`);
    check(await js('const m = __antilego.terrain.map, h = document.getElementById("stage-map"); return Math.abs(m.getCanvas().clientWidth - h.clientWidth) <= 1 && Math.abs(m.getCanvas().clientHeight - h.clientHeight) <= 1 && h.clientWidth > 1000'),
      '지도가 무대 크기로 다시 그려짐');
    check(await js('return __antilego.state.open && document.getElementById("panel").getAttribute("aria-hidden") === "false"'), '패널은 뒤에서 열린 채 유지');
    check(await js('return Math.abs(__antilego.terrain.map.getPitch() - 60) < .01'), '무대는 60° 기울인 구도로 시작');
    // 하늘과 더 큰 기울기는 무대에서만. 닫으면 패널의 최대 기울기(55°)로 돌아간다.
    check(await js('const m = __antilego.terrain.map; return m.getMaxPitch() === 78 && !!m.getSky()?.["fog-color"] && __antilego.terrain.look.sky === true'), '무대는 최대 기울기 78°, 하늘과 안개를 켬');
    await clickSel(c, '#stage-right'); await settle();
    check(await js('return Math.abs(__antilego.terrain.map.getBearing() - 30) < .01'), '오른쪽으로 돌리기 30°');
    await clickSel(c, '#stage-left'); await settle();
    await clickSel(c, '#stage-tilt'); await settle();
    check(await js('const m = __antilego.terrain.map; return Math.abs(m.getBearing()) < .01 && m.getPitch() < .01 && document.getElementById("stage-tilt").getAttribute("aria-pressed") === "false"'), '왼쪽으로 돌리기, 기울이기 끔(위에서 보기)');
    await clickSel(c, '#stage-tilt'); await settle();
    check(await js('const m = __antilego.terrain.map; return !!m.getLayer("outside") && !__antilego.terrain.seesOutside() && document.getElementById("stage-legend-out").hidden'),
      '좁은 장면에서는 자료 범위 밖 안내를 띄우지 않음');
    // 높이 과장: 2배로 시작하고 화면에 밝힌다. 닫으면 패널 지도는 1배로 돌아간다.
    check(s.note.includes('높이 2배 과장') && await js('return __antilego.terrain.look.exaggeration === 2 && __antilego.terrain.map.getTerrain().exaggeration === 2'),
      '무대는 높이 2배로 시작하고 "높이 2배 과장"을 밝힘');
    const h = {};
    for (const x of [1, 3]) {
      await clickSel(c, `#stage [data-x="${x}"]`); await settle();
      h[x] = await js('const m = __antilego.terrain.map; return m.queryTerrainElevation(m.getCenter())');
      if (x === 1) check(await js('return document.getElementById("stage-note").textContent === "현대 지형 참고 · 고대 지형 복원 아님"'), '1배에서는 과장 표기 없음');
    }
    check(h[1] > 50 && Math.abs(h[3] / h[1] - 3) < .05, `높이 3배에서 지형 높이가 3배 (${Math.round(h[1])}m → ${Math.round(h[3])}m)`);
    check(await js(`const on = x => document.querySelector('#stage [data-x="' + x + '"]').getAttribute('aria-pressed');
      return document.getElementById('stage-note').textContent.includes('높이 3배 과장') && on(3) === 'true' && on(1) === 'false' && on(2) === 'false'`), '고른 배율이 표기와 버튼에 반영');
    // 고도 색과 짙은 음영: 무대에서만 켜고, 닫으면 패널 지도는 예전 그대로다.
    const layerState = () => js(`const m = __antilego.terrain.map, ids = m.getStyle().layers.map(l => l.id);
      return { tint: ids.indexOf('tint') >= 0 && ids.indexOf('tint') === ids.indexOf('relief') - 1, source: !!m.getSource('tint'),
        shade: m.getPaintProperty('relief', 'hillshade-exaggeration'), legend: !document.getElementById('stage-legend').hidden,
        pressed: document.getElementById('stage-tint').getAttribute('aria-pressed'), loaded: m.loaded() }`);
    let look = await layerState();
    check(look.tint && look.source && look.legend && look.pressed === 'true', '무대는 고도 색을 켜고 범례를 보임');
    check(look.shade === .8, '무대는 짙은 음영을 씀');
    check(look.loaded, '색 레이어를 더한 뒤에도 지도가 다 그려짐(멈춘 타일 없음)');
    await clickSel(c, '#stage-tint'); await settle();
    look = await layerState();
    check(!look.tint && !look.source && !look.legend && look.pressed === 'false', '고도 색을 끄면 레이어와 범례가 사라짐');
    await clickSel(c, '#stage-tint'); await settle();
    look = await layerState();
    check(look.tint && look.legend && look.loaded, '고도 색을 다시 켬');
    // 무대에서 다른 지명을 골라도 방문 기록이 늘지 않는다.
    await js('[...document.querySelectorAll("#stage .terrain-label[data-place]")].find(e => e.getAttribute("aria-pressed") === "false" && getComputedStyle(e).visibility !== "hidden").click()');
    await sleep(150);
    const picked = await view();
    check(picked.sel && picked.sel !== before.sel && picked.len === before.len, '무대에서 지명을 골라도 방문 기록이 늘지 않음');
    await js('window.scrollTo(0, 60)'); // 무대 뒤에서 본문이 움직였더라도 닫으면 되돌린다.
    await key(c, 'Escape');
    s = await stage();
    check(!s.open && s.home, 'Esc로 무대가 닫히고 지도가 패널의 제자리로 돌아옴');
    check(await js('return __antilego.state.open && !__antilego.pick.open'), 'Esc가 무대만 닫고 패널은 그대로');
    check(await js('return __antilego.terrain.look.exaggeration === 1 && __antilego.terrain.map.getTerrain().exaggeration === 1'), '닫으면 패널 지도는 높이 1배');
    look = await layerState();
    check(!look.tint && !look.source && look.shade === .4 && await js('return __antilego.terrain.look.relief === "calm" && __antilego.terrain.look.tint === false'),
      '닫으면 패널 지도의 음영과 색이 예전 그대로');
    check(await js('const m = __antilego.terrain.map; return m.getMaxPitch() === 55 && !m.getSky() && __antilego.terrain.look.sky === false'), '닫으면 최대 기울기 55°, 하늘 없음');
    check(await order() === panelOrder && await js('const m = __antilego.terrain.map; return ["tint", "caspian", "outside"].every(id => !m.getSource(id)) && __antilego.terrain.look.mask === false'),
      '닫으면 패널 지도의 레이어 순서가 열기 전과 같고 무대의 소스가 남지 않음');
    const after = await view();
    check(same(before, after), `읽던 자리 복귀: 스크롤·선택·지도 시점·방문 기록 (${JSON.stringify(after.cam.map(v => +v.toFixed(4)))}, y=${after.y})`);
    if (!same(before, after)) console.log(JSON.stringify({ before, after }));
    check(s.focus === 'stage-open', `포커스가 연 버튼으로 복귀 (${s.focus})`);
    await settle();
    check(same(before, await view()), '지도가 다시 그려진 뒤에도 같은 자리');

    // 3) 키보드만으로 열고 닫기.
    await key(c, 'Enter');
    s = await stage();
    check(s.open && s.focus === 'stage-close', 'Enter로 열면 닫기 버튼에 포커스');
    let trapped = true;
    for (let i = 0; i < 9; i++) { await key(c, 'Tab'); trapped &&= await js('const a = document.activeElement; return a === document.body || document.getElementById("stage").contains(a)'); }
    check(trapped, 'Tab이 무대 밖 요소로 나가지 않음');
    await js('document.getElementById("stage-in").focus()'); await key(c, 'Enter'); await settle();
    check(await js('return document.getElementById("stage").open'), '무대 안 버튼의 Enter가 무대를 닫지 않음');
    await key(c, 'g');
    check(await js('return !__antilego.pick.open'), '무대가 열린 동안 뒤쪽 단축키(성경 찾기)가 눌리지 않음');
    await js('document.getElementById("stage-close").focus()'); await key(c, 'Enter');
    s = await stage();
    check(!s.open && s.home && s.focus === 'stage-open', '닫기 버튼의 Enter로 닫고 포커스 복귀');
    check(same(before, await view()), '키보드로 여닫은 뒤에도 읽던 자리');

    // 4) 움직임 줄이기: 열자마자 구도가 정해진다.
    await c.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    check(await js('__antilegoStage.open(); const m = __antilego.terrain.map; return !m.isEasing() && m.getPitch() > 40'), '움직임 줄이기 설정이면 구도 전환을 건너뜀');
    await js('__antilegoStage.close()');
    await c.send('Emulation.setEmulatedMedia', { features: [] });

    // 5) 지형이 실패하면 무대가 닫히고 간단 지도로 돌아간다.
    await js('__antilegoStage.open()'); await settle();
    await js('__antilego.terrain.fail()');
    await until('!document.getElementById("stage").open');
    s = await stage();
    check(!s.open && s.home && await js('return !__antilego.terrainActive() && getComputedStyle(document.getElementById("stage-open")).display === "none"'),
      '지형 실패 시 무대가 닫히고 버튼이 숨음');
    check(await js('return document.getElementById("map").childElementCount > 0 && scrollY === ' + before.y), '간단 지도가 다시 보이고 스크롤 유지');

    // 6) 무대가 열린 동안 장이 바뀌면 되돌리지 않고 닫는다.
    await goto('/?lab=stage#Judg.13', 13);
    await js('__antilego.setPanel(true)'); await until('__antilego.terrainActive()');
    await js('__antilegoStage.open()'); await settle();
    await js('location.hash = "#Judg.14"');
    await until('__antilego.state.data?.chapter === 14 && !document.getElementById("stage").open');
    s = await stage();
    check(!s.open && s.home && await js('return location.hash === "#Judg.14" && __antilego.terrain.map.getPitch() === 0'), '장이 바뀌면 무대를 닫고 새 장의 지도로');

    // 7) 광역 장면(사도행전 27장): 자료 범위 밖을 중립색으로 가리고 무엇인지 밝힌다.
    const wide = async theme => {
      await preset(c, theme);
      await goto('/?lab=stage#Acts.27', 27);
      await js('__antilego.setPanel(true)'); await until('__antilego.terrainActive()'); await settle();
    };
    await wide('light');
    check(await js('return !__antilego.terrain.map.getLayer("outside")'), '패널 지도는 범위 밖을 가리지 않음(예전 그대로)');
    await js('__antilegoStage.open()'); await settle();
    check(await js('return Math.abs(__antilego.terrain.map.getPitch() - 45) < .01'), '광역 장면은 45°로 시작');
    check((await order()).endsWith('rivers,outside,outside-edge') && await js('const e = document.getElementById("stage-legend-out"); return __antilego.terrain.seesOutside() && !e.hidden && e.textContent.includes("자료 범위 밖") && __antilego.terrain.map.loaded()'),
      '범위 밖이 보이면 가리고 범례에 밝힘');
    let [beyond, caspian, inside] = await colorsAt(c, [[24, 46.5], [49.3, 42], [32, 39]]);
    check(nearColor(beyond, [228, 224, 215]) && !nearColor(inside, beyond), `범위 밖은 중립색, 범위 안은 그대로 (${beyond} / ${inside})`);
    check(nearColor(caspian, [207, 227, 230]), `카스피해는 바다색 (${caspian})`);
    // 다른 실험 기능의 덧그림: 무대의 가리기에 묻히지 않고, 오류가 나도 지형을 내리지 않는다.
    const patch = `{ type: 'geojson', data: { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [[[24, 33], [28, 33], [28, 34.6], [24, 34.6], [24, 33]]] } } }`;
    check(await js(`return __antilego.terrain.addOverlay('probe', { sources: { 'probe-a': ${patch} }, layers: [{ id: 'probe-l', type: 'fill', source: 'probe-a', paint: { 'fill-color': '#b03060' } }] })`), '무대에서 덧그림을 더함');
    await settle();
    const [drawn] = await colorsAt(c, [[27, 33.6]]);
    check((await order()).endsWith('outside,outside-edge,probe-l') && nearColor(drawn, [176, 48, 96]), `덧그림이 무대에 보임 (${drawn})`);
    check(await js(`return !__antilego.terrain.addOverlay('broken', { layers: [{ id: 'broken-l', type: 'line', source: 'nowhere' }] }) && __antilego.terrainActive()`), '틀린 덧그림은 거절하고 지형은 유지');
    await js(`__antilego.terrain.addOverlay('late', { sources: { 'late-a': { type: 'geojson', data: './data/none.json' } }, layers: [{ id: 'late-l', type: 'line', source: 'late-a' }], onError: () => { window.__lateDropped = true; } })`);
    check(await until('window.__lateDropped') && await js('return __antilego.terrainActive() && document.getElementById("stage").open && !__antilego.terrain.map.getSource("late-a") && !!__antilego.terrain.map.getLayer("probe-l")'),
      '자료를 못 받은 덧그림만 사라지고 지형과 무대, 다른 덧그림은 그대로');
    await clickSel(c, '#stage-tint');
    check(await js('return document.getElementById("stage-legend-tint").hidden && !document.getElementById("stage-legend-out").hidden && !document.getElementById("stage-legend").hidden'), '고도 색을 꺼도 범위 밖 안내는 남음');
    await js('__antilegoStage.close()');
    check((await order()).endsWith('rivers,probe-l') && await js('return __antilego.terrain.removeOverlay("probe") && !__antilego.terrain.map.getSource("probe-a")'), '무대를 닫아도 덧그림은 남고, 지우면 없어짐');
    // 시점 유지: 켜 두면 장이 바뀌어도, 무대를 열어도 보던 곳을 옮기지 않는다.
    const spot = () => js('const m = __antilego.terrain.map, p = m.getCenter(); return [p.lng, p.lat, m.getZoom()].map(v => +v.toFixed(4)).join()');
    await js('__antilego.terrain.holdView(true, "probe"); __antilego.terrain.map.jumpTo({ center: [25, 37], zoom: 6.2 }); location.hash = "#Acts.28"');
    await until('__antilego.state.data?.chapter === 28 && __antilego.terrain.key === "Acts.28/"'); await settle();
    check(await spot() === '25,37,6.2', '시점 유지를 켜면 장이 바뀌어도 카메라가 그대로');
    await js('__antilegoStage.open()'); await settle();
    check(await spot() === '25,37,6.2' && await js('return __antilego.terrain.map.getPitch() > 40'), '그동안 무대를 열면 보던 곳에서 기울이기만 함');
    await js('__antilegoStage.close(); __antilego.terrain.holdView(false, "probe"); location.hash = "#Acts.27"');
    await until('__antilego.state.data?.chapter === 27 && __antilego.terrain.key === "Acts.27/"');
    check(await spot() !== '25,37,6.2' && await js('return document.querySelectorAll(".terrain-label:not(.is-region)[data-place]").length > 5'), '놓으면 다시 장의 범위로 맞추고, 지명 표지의 클래스 이름은 그대로');
    await wide('dark');
    await js('location.hash = "#Acts.27/" + document.querySelector(".terrain-label[data-place]").dataset.place'); await until('__antilego.state.sel'); await settle();
    await js('__antilegoStage.open()'); await settle();
    check(await js('const m = __antilego.terrain.map; return m.getZoom() < 5.5 && Math.abs(m.getPitch() - 45) < .01 && document.querySelectorAll("#stage .terrain-label.is-focus").length === 1'), '지명을 고른 채 열어도 장면 전체를 보여 주고 고른 지명만 강조');
    [beyond, caspian] = await colorsAt(c, [[24, 46.5], [49.3, 42]]);
    check(nearColor(beyond, [21, 19, 17]) && nearColor(caspian, [29, 42, 48]), `다크 테마에서도 같은 구분 (${beyond} / ${caspian})`);

    // 8) 모바일 폭.
    await metrics(c, { width: 390, height: 844, mobile: true });
    await goto('/?lab=stage#Judg.13', 13);
    await js('__antilego.setPanel(true)'); await until('__antilego.terrainActive()'); await settle();
    await js('window.scrollTo(0, 120)');
    const mobile = await view();
    await clickSel(c, '#stage-open'); await settle();
    s = await stage();
    check(s.open && s.rect[0] === 0 && s.rect[1] === 0 && s.rect[2] === 390 && s.rect[3] === 844, `모바일에서 무대가 화면 전체 (${s.rect.join(',')})`);
    check(await js(`const d = document.getElementById('stage'); return document.documentElement.scrollWidth <= innerWidth && d.scrollWidth <= d.clientWidth
      && [...d.querySelectorAll('button, .stage-note, .stage-attr')].every(e => { const r = e.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight; })`),
      '모바일 폭에서 가로 넘침 없음, 조작부가 화면 안');
    check(await js('return [...document.querySelectorAll("#stage .stage-head button, #stage .stage-foot button")].every(b => b.getBoundingClientRect().height >= 40)'), '모바일에서 무대 조작 버튼 높이 40px 이상');
    // 원천별 출처: 접어 두고, 펴면 지도 위에 뜬다. Esc는 이것부터 닫는다.
    const src = () => js(`const d = document.getElementById('stage-src'), b = d.querySelector('.stage-src-body'), r = b.getBoundingClientRect(), t = b.textContent;
      return { open: d.open, stage: document.getElementById('stage').open, shown: b.checkVisibility(), inside: r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight,
        flat: b.scrollWidth <= b.clientWidth && document.getElementById('stage').scrollWidth <= innerWidth, top: b.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)),
        names: ['Copernicus WorldDEM-30', '책임을 지지 않습니다', 'METI and NASA', 'INGV', 'Regione Siciliana', 'Regione Autonoma della Sardegna', '키프로스 토지측량국', 'IGN', 'Natural Earth'].filter(n => !t.includes(n)),
        tap: d.querySelector('summary').getBoundingClientRect().height, focus: document.activeElement === d.querySelector('summary') }`);
    let from = await src();
    check(!from.open && !from.shown && from.tap >= 24, `출처는 접힌 채로 시작, 누르는 높이 ${from.tap}px`);
    await clickSel(c, '#stage-src summary');
    from = await src();
    check(from.open && from.shown && from.inside && from.flat && from.top && from.names.length === 0, `출처를 펴면 화면 안에서 지도 위에 뜨고, 범위 안 원천과 면책 문장이 다 있음${from.names.length ? ' (빠짐: ' + from.names.join() + ')' : ''}`);
    await key(c, 'Escape');
    from = await src();
    check(!from.open && from.stage && from.focus, 'Esc는 출처만 닫고 무대는 그대로 둠');
    await clickSel(c, '#stage-close');
    s = await stage();
    check(!s.open && s.home && same(mobile, await view()), '모바일에서 닫으면 읽던 자리 복귀');
    await metrics(c, { width: 1280, height: 640 });

    // 9) 간단 지도 모드에서는 버튼을 숨긴다.
    await goto('/?map=simple&lab=stage#Judg.13', 13);
    await js('__antilego.setPanel(true)'); await sleep(300);
    check(await js('const b = document.getElementById("stage-open"); return !!b && getComputedStyle(b).display === "none" && __antilegoStage.open() === false && !document.getElementById("stage").open'),
      '간단 지도(?map=simple)에서는 무대 버튼을 숨기고 열지 않음');
  }
  const errors = c.events.filter(e => e.method === 'Runtime.exceptionThrown' || e.method === 'Runtime.consoleAPICalled' && e.params.type === 'error');
  check(errors.length === 0, `JS 예외·console.error ${errors.length}건`);
  if (errors.length) console.log(JSON.stringify(errors).slice(0, 2000));
  console.log(`Map stage browser: ${count - failures.length}/${count} PASS`);
  if (failures.length) process.exitCode = 1;
} finally { c.close(); }
