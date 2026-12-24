// 지도 무대(?lab=stage): 실제 지형 타일이 필요한 검사. `run.mjs --terrain`일 때만 돈다(인터넷 필요).
import * as base from '../../08-versions/verify/cdp.mjs';
import { colorsAt, key, nearColor, preset, settle as settleMap } from './stage-driver.mjs';
const { evalJs, sleep, clickSel, metrics } = base;
const ORIGIN = process.env.WEB_ORIGIN || 'http://127.0.0.1:8765';
const c = await base.connect(Number(process.env.CDP_PORT || 9222)), failures = []; let count = 0;
const js = code => evalJs(c, code);
const check = (value, label) => { count++; console.log(`${value ? 'PASS' : 'FAIL'} | ${label}`); if (!value) failures.push(label); };
const until = async (expr, tries = 300) => {
  for (let i = 0; i < tries; i++) { if (await js(`return !!(${expr})`)) return true; await sleep(100); }
  return false;
};
// 실제 타일을 받는 시간까지 넉넉히 기다린다.
const settle = async () => { const ok = await settleMap(c, 60000); if (!ok) console.log('WARN | 60초가 지나도 지도가 다 그려지지 않음'); return ok; };
const demRequests = () => c.events.filter(e => e.method === 'Network.requestWillBeSent' && e.params.request.url.includes('tiles.mapterhorn.com')).length;
const JERUSALEM = '[35.2345, 31.7767]';
const height = () => js(`return __antilego.terrain.map.queryTerrainElevation(${JERUSALEM})`);
await c.send('Network.enable'); await c.send('Page.enable'); await c.send('Runtime.enable');
try {
  await metrics(c, { width: 1280, height: 720 });
  await c.send('Page.navigate', { url: 'about:blank' }); await sleep(100);
  await c.send('Page.navigate', { url: ORIGIN + '/?lab=stage#Luke.10' });
  await until('window.__antilego?.state.data?.chapter === 10');
  await js('__antilego.setPanel(true)');
  check(await until('__antilego.terrainActive()'), '실제 타일로 지형 지도 준비');
  await settle();
  const view = () => js(`const m = __antilego.terrain.map, p = m.getCenter(); return [p.lng, p.lat, m.getZoom(), m.getPitch(), m.getBearing()]`);
  const before = await view(), flat = await height();
  check(flat > 400 && flat < 1000, `패널 지도는 높이 1배 (예루살렘 ${Math.round(flat)}m)`);

  const t0 = Date.now();
  await clickSel(c, '#stage-open'); await settle();
  console.log(`INFO | 무대 열기부터 다 그려질 때까지 ${Date.now() - t0}ms, 지형 타일 요청 누계 ${demRequests()}건`);
  check(await js('return document.getElementById("stage").open && __antilego.terrain.look.exaggeration === 2 && document.getElementById("stage-note").textContent.includes("높이 2배 과장")'),
    '무대는 높이 2배로 시작하고 화면에 밝힘');
  const requests = demRequests(), heights = {};
  for (const x of [1, 3, 2]) {
    await clickSel(c, `#stage [data-x="${x}"]`); await settle();
    heights[x] = await height();
    check(await js(`return __antilego.terrain.map.getTerrain().exaggeration === ${x} && document.querySelector('#stage [data-x="${x}"]').getAttribute('aria-pressed') === 'true'`), `높이 ${x}배 선택`);
  }
  check(Math.abs(heights[2] / heights[1] - 2) < .03 && Math.abs(heights[3] / heights[1] - 3) < .03,
    `지형 높이가 배율만큼 커짐 (${[1, 2, 3].map(x => Math.round(heights[x])).join(' / ')}m)`);
  check(demRequests() === requests, `배율을 바꿔도 지형 타일을 다시 받지 않음 (${requests}건 유지)`);
  check(await js('return !document.getElementById("stage-note").textContent.includes("과장") || __antilego.terrain.look.exaggeration > 1'), '과장 표기가 배율과 일치');

  // 고도 색(실제 타일): 켜고 꺼도 지형이 유지되고 지도가 다 그려진다.
  const tint = () => js(`const m = __antilego.terrain.map, ids = m.getStyle().layers.map(l => l.id);
    return { on: ids.indexOf('tint') === ids.indexOf('relief') - 1 && ids.includes('tint'), loaded: m.loaded(), active: __antilego.terrainActive() }`);
  let state = await tint();
  check(state.on && state.loaded && state.active, '무대의 고도 색 레이어가 음영 아래에 놓이고 다 그려짐');
  await clickSel(c, '#stage-tint'); await settle();
  state = await tint();
  check(!state.on && state.loaded && state.active, '고도 색을 꺼도 지형 유지');
  await clickSel(c, '#stage-tint'); await settle();
  state = await tint();
  check(state.on && state.loaded && state.active, '고도 색을 다시 켜도 지형 유지');
  console.log(`INFO | 고도 색까지 켠 뒤 지형 타일 요청 누계 ${demRequests()}건`);
  // 더 큰 기울기(실제 타일): 78°까지 눕혀도 지형이 유지되고 다 그려진다.
  await js('__antilego.terrain.map.jumpTo({ pitch: 90 })'); await settle();
  check(await js('const m = __antilego.terrain.map; return Math.abs(m.getPitch() - 78) < .01 && m.loaded() && __antilego.terrainActive() && !!m.getSky()'), '무대에서는 78°까지 기울고(그 이상은 막음) 지형 유지');
  console.log(`INFO | 78° 기울인 뒤 지형 타일 요청 누계 ${demRequests()}건`);

  await js('__antilegoStage.close()'); await settle();
  const after = await view();
  check(before.every((v, i) => Math.abs(v - after[i]) < 1e-6), '닫으면 지도 시점 복귀');
  check(await js('return __antilego.terrain.look.exaggeration === 1 && __antilego.terrain.map.getTerrain().exaggeration === 1') && Math.abs(await height() - flat) < 1,
    '닫으면 패널 지도는 다시 높이 1배');
  check(await js('const m = __antilego.terrain.map; return !m.getLayer("tint") && !m.getSource("tint") && m.getPaintProperty("relief", "hillshade-exaggeration") === .4'),
    '닫으면 패널 지도의 음영과 색이 예전 그대로');
  check(await js('const m = __antilego.terrain.map; return m.getMaxPitch() === 55 && !m.getSky()'), '닫으면 최대 기울기 55°, 하늘 없음');

  // 광역 장면(실제 타일): 범위 밖은 중립색, 지중해와 카스피해는 바다색, 해수면 아래의 땅은 회녹색으로 갈린다.
  await preset(c, 'light');
  await c.send('Page.navigate', { url: ORIGIN + '/?lab=stage#Acts.27' });
  await until('window.__antilego?.state.data?.chapter === 27');
  await js('__antilego.setPanel(true)'); await until('__antilego.terrainActive()'); await settle();
  await js('__antilegoStage.open()'); await settle(); await sleep(300);
  const [north, northwest, medi, caspian, qattara] = await colorsAt(c, [[24, 46.5], [9, 45.5], [19, 35], [49.3, 42], [27.3, 29.8]]);
  const SEA = [207, 227, 230], OUT = [228, 224, 215];
  check(nearColor(north, OUT) && nearColor(northwest, OUT), `범위 밖(발칸 북부·알프스)은 바다도 땅도 아닌 중립색 (${north} / ${northwest})`);
  check(nearColor(medi, SEA) && nearColor(caspian, SEA), `지중해와 카스피해는 바다색 (${medi} / ${caspian})`);
  check(!nearColor(qattara, SEA, 20) && qattara[1] >= qattara[0] && qattara[1] > qattara[2], `해수면 아래의 땅(카타라 저지)은 회녹색 (${qattara})`);

  // 다른 실험 기능을 위한 진입점(실제 타일): 덧그림이 무대를 여닫아도 남고, 덧그림의 오류가 지형을 내리지 않으며, 시점 유지가 지켜진다.
  const patch = `{ type: 'geojson', data: { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [[[24, 33], [28, 33], [28, 34.6], [24, 34.6], [24, 33]]] } } }`;
  const added = await js(`return __antilego.terrain.addOverlay('probe', { sources: { 'probe-a': ${patch} }, layers: [{ id: 'probe-l', type: 'fill', source: 'probe-a', paint: { 'fill-color': '#b03060' } }] })`);
  check(added && await settle() && nearColor((await colorsAt(c, [[27, 33.6]]))[0], [176, 48, 96]), '덧그림이 무대의 지형 위에 보이고 지도가 다 그려짐');
  await js(`__antilego.terrain.addOverlay('late', { sources: { 'late-a': { type: 'geojson', data: './data/none.json' } }, layers: [{ id: 'late-l', type: 'line', source: 'late-a' }], onError: () => { window.__lateDropped = true; } })`);
  check(await until('window.__lateDropped') && await js('return __antilego.terrainActive() && !__antilego.terrain.map.getSource("late-a")') && await settle(), '자료를 못 받은 덧그림만 버리고 지형 유지');
  await js('__antilegoStage.close()');
  check(await settle() && await js('return !!__antilego.terrain.map.getLayer("probe-l") && !__antilego.terrain.map.getLayer("outside") && __antilego.terrain.removeOverlay("probe")'), '무대를 닫아도 덧그림 유지, 지우면 없어짐');
  await js('__antilego.terrain.holdView(true, "probe"); __antilego.terrain.map.jumpTo({ center: [25, 37], zoom: 6.2 }); location.hash = "#Acts.28"');
  await until('__antilego.state.data?.chapter === 28 && __antilego.terrain.key === "Acts.28/"');
  check(await settle() && await js('const m = __antilego.terrain.map, p = m.getCenter(); return Math.abs(p.lng - 25) < 1e-6 && Math.abs(p.lat - 37) < 1e-6 && Math.abs(m.getZoom() - 6.2) < 1e-6 && __antilego.terrain.holdView(false, "probe") === false'),
    '시점 유지를 켜면 장이 바뀌어도 카메라가 그대로');
  // 지시서의 네 장면(실제 타일): 지명을 하나 고르고 읽던 자리에서 열었다가 Esc로 닫으면 모두 그대로 돌아온다.
  const seat = () => js(`const m = __antilego.terrain.map, p = m.getCenter(); return { cam: [p.lng, p.lat, m.getZoom(), m.getPitch(), m.getBearing()],
    rest: [scrollY, document.getElementById('panel').scrollTop, location.hash, __antilego.state.sel || null, history.length].join('|') }`);
  for (const [chapter, tilt] of [['Judg.13', 60], ['Josh.10', 60], ['Acts.27', 45], ['Luke.10', 60]]) {
    await c.send('Page.navigate', { url: 'about:blank' }); await sleep(100);
    await c.send('Page.navigate', { url: `${ORIGIN}/?lab=stage#${chapter}` });
    await until(`window.__antilego?.state.data?.chapter === ${chapter.split('.')[1]}`);
    await js('__antilego.setPanel(true)'); await until('__antilego.terrainActive()'); await settle();
    await js('__antilegoStage.open()'); await settle();
    const whole = await js('return __antilego.terrain.map.getZoom()');
    await js('__antilegoStage.close()'); await settle();
    await js(`location.hash = '#${chapter}/' + document.querySelector('.terrain-label[data-place]').dataset.place`); await until('__antilego.state.sel'); await settle();
    await js('window.scrollTo(0, 160)'); await sleep(100);
    const sat = await seat();
    await clickSel(c, '#stage-open');
    const drawn = await settle(), [pitch, zoom] = await js('const m = __antilego.terrain.map; return document.getElementById("stage").open ? [m.getPitch(), m.getZoom()] : [-1, -1]');
    await key(c, 'Escape'); await settle();
    const back = await seat();
    check(drawn && Math.abs(pitch - tilt) < .01 && Math.abs(zoom - whole) < .01 && await js('return !document.getElementById("stage").open') && sat.rest === back.rest && sat.cam.every((v, i) => Math.abs(v - back.cam[i]) < 1e-6),
      `${chapter}: 지명을 골라도 무대는 장면 전체(배율 ${zoom.toFixed(1)})를 ${tilt}°로 열고, 닫으면 읽던 자리(${back.rest.split('|')[2]}, 스크롤 ${back.rest.split('|')[0]}) 그대로`);
  }
  const errors = c.events.filter(e => e.method === 'Runtime.exceptionThrown' || e.method === 'Runtime.consoleAPICalled' && e.params.type === 'error');
  check(errors.length === 0, `JS 예외·console.error ${errors.length}건`);
  if (errors.length) console.log(JSON.stringify(errors).slice(0, 2000));
  console.log(`Map stage terrain: ${count - failures.length}/${count} PASS`);
  if (failures.length) process.exitCode = 1;
} finally { c.close(); }
