// 비교 스크린샷과 성능 기록을 만든다(실제 지형 타일, 인터넷 필요). 자동 검사에는 들어가지 않는다.
// 사용: 미리보기 서버와 디버그 포트를 연 헤드리스 Chrome을 띄운 뒤
//   CDP_PORT=<포트> WEB_ORIGIN=http://127.0.0.1:8771 node spikes/13-map-stage/verify/shots.mjs [이름 일부 | perf]
// 이름 일부(예: acts27)를 주면 그 이름이 든 사진만 다시 찍는다. perf를 주면 사진은 찍지 않고 성능만 잰다(perf.json).
import * as base from '../../08-versions/verify/cdp.mjs';
import { writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const { evalJs, sleep, metrics } = base;
const ORIGIN = process.env.WEB_ORIGIN || 'http://127.0.0.1:8771';
const OUT = fileURLToPath(new URL('../shots/', import.meta.url));
mkdirSync(OUT, { recursive: true });
const c = await base.connect(Number(process.env.CDP_PORT || 9222));
const js = code => evalJs(c, code);
const until = async (expr, tries = 300) => {
  for (let i = 0; i < tries; i++) { if (await js(`return !!(${expr})`)) return true; await sleep(100); }
  throw new Error('Timeout: ' + expr);
};
// 지도가 멈추고 다 그려질 때까지 걸린 시간(ms).
const settle = () => js(`const m = __antilego.terrain.map, t0 = performance.now(); return await new Promise(done => {
  const timer = setTimeout(() => done(-1), 12000); m.once('idle', () => { clearTimeout(timer); done(Math.round(performance.now() - t0)); }); m.triggerRepaint(); });`);
const dem = () => c.events.filter(e => e.method === 'Network.requestWillBeSent' && e.params.request.url.includes('tiles.mapterhorn.com')).length;
const shot = async name => {
  const r = await c.send('Page.captureScreenshot', { format: 'jpeg', quality: 80 });
  writeFileSync(OUT + name + '.jpg', Buffer.from(r.data, 'base64'));
};
await c.send('Network.enable'); await c.send('Page.enable'); await c.send('Runtime.enable');
await c.send('Network.setCacheDisabled', { cacheDisabled: true });
// 테마는 지형을 만들기 전에 정한다(지형이 뜬 뒤 테마를 바꾸면 기존 theme()가 타일을 다시 읽는다).
async function load(chapter, { theme = 'light', width = 1280, height = 720 } = {}) {
  await metrics(c, { width, height, mobile: width < 600 });
  await c.send('Page.navigate', { url: ORIGIN + '/data/attribution.json' }); await sleep(200);
  await js(`localStorage.clear(); localStorage.setItem('theme', '${theme}')`);
  c.events.length = 0;
  await c.send('Page.navigate', { url: `${ORIGIN}/?lab=stage#${chapter}` });
  await until('window.__antilego?.state.data');
  await js('__antilego.setPanel(true)');
  await until('__antilego.terrainActive()');
  await settle();
}
async function openStage() {
  const before = dem();
  const ms = await js(`const m = __antilego.terrain.map, t0 = performance.now(); __antilegoStage.open(); return await new Promise(done => {
    const timer = setTimeout(() => done(-1), 15000); m.once('idle', () => { clearTimeout(timer); done(Math.round(performance.now() - t0)); }); });`);
  await sleep(300);
  return { ms, requests: dem() - before, panelRequests: before };
}
// 무대를 30° 돌리는 1초 동안의 프레임 간격(ms).
const spin = () => js(`const m = __antilego.terrain.map; let n = 0, t0 = performance.now(), run = true; const tick = () => { n++; if (run) requestAnimationFrame(tick); }; requestAnimationFrame(tick);
  m.easeTo({ bearing: 30, duration: 1000 }); await new Promise(r => m.once('moveend', r)); run = false; return Math.round((performance.now() - t0) / Math.max(1, n) * 10) / 10`);
const pick = async ({ x, tint, relief }) => {
  if (x) await js(`document.querySelector('#stage [data-x="${x}"]').click()`);
  if (tint != null) await js(`if ((document.getElementById('stage-tint').getAttribute('aria-pressed') === 'true') !== ${tint}) document.getElementById('stage-tint').click()`);
  if (relief) await js(`__antilego.terrain.setLook({ relief: '${relief}' })`);
  await settle(); await sleep(200);
};
const only = process.argv[2] || '', want = name => name.includes(only);
try {
  // 1) 네 장의 무대(라이트, 무대 기본값). 패널과 나란히 볼 수 있게 여호수아 10장은 패널 지도도 남긴다.
  for (const [name, chapter] of [['judg13', 'Judg.13'], ['josh10', 'Josh.10'], ['acts27', 'Acts.27'], ['luke10', 'Luke.10']]) {
    if (!want(`stage-${name}-light`) && !(name === 'josh10' && want('panel-josh10-light'))) continue;
    await load(chapter);
    if (name === 'josh10') { await js('document.getElementById("z-terrain").click()'); await sleep(500); await settle(); await shot('panel-josh10-light'); await js('document.getElementById("z-terrain").click()'); await sleep(500); await settle(); }
    await openStage(); await shot(`stage-${name}-light`);
  }
  // 2) 누가복음 10장: 높이 1·2·3배 × 고도 색 켬·끔, 그리고 1배에서 음영 비교(960×600).
  if (want('compare-luke10')) {
    await load('Luke.10', { width: 960, height: 600 });
    await openStage();
    for (const x of [1, 2, 3]) for (const tint of [false, true]) { await pick({ x, tint }); await shot(`compare-luke10-x${x}-${tint ? 'tint' : 'plain'}`); }
    await pick({ x: 1, tint: false, relief: 'calm' }); await shot('compare-luke10-x1-plain-calm-shade');
  }
  // 3) 좁은 장면(사사기 13장)에서도 같은 비교.
  if (want('compare-judg13')) {
    await load('Judg.13', { width: 960, height: 600 });
    await openStage();
    for (const [x, tint] of [[1, false], [2, true], [3, true]]) { await pick({ x, tint }); await shot(`compare-judg13-x${x}-${tint ? 'tint' : 'plain'}`); }
  }
  // 4) 다크 테마. 그리고 가장 많이 눕힌 화면(78°, 지평선과 자료 범위의 가장자리).
  for (const [name, chapter] of [['luke10', 'Luke.10'], ['judg13', 'Judg.13'], ['acts27', 'Acts.27']]) {
    if (!want(`stage-${name}-dark`)) continue;
    await load(chapter, { theme: 'dark' }); await openStage(); await shot(`stage-${name}-dark`);
  }
  if (want('stage-acts27-78')) { await load('Acts.27'); await openStage(); await js('__antilego.terrain.map.jumpTo({ pitch: 78 })'); await settle(); await sleep(200); await shot('stage-acts27-78'); }
  // 원천별 출처를 편 화면.
  for (const [name, size] of [['stage-sources', {}], ['stage-sources-mobile', { width: 390, height: 844 }]]) {
    if (!want(name) || only === 'stage-sources-mobile' && !size.width) continue;
    await load('Acts.27', size); await openStage(); await js('document.getElementById("stage-src").open = true'); await sleep(200); await shot(name);
  }
  // 5) 모바일 폭(390×844).
  for (const [name, chapter] of [['luke10', 'Luke.10'], ['judg13', 'Judg.13'], ['acts27', 'Acts.27']]) {
    if (!want(`stage-${name}-mobile`)) continue;
    await load(chapter, { width: 390, height: 844 }); await openStage(); await shot(`stage-${name}-mobile`);
  }
  // 6) 성능: 장면마다 다섯 번 열어 가운데 값과 범위를 적는다. 시간은 타일 서버의 응답에 따라 크게 달라진다.
  if (only === 'perf') {
    const perf = [], middle = list => [...list].sort((a, b) => a - b)[list.length >> 1];
    for (const [chapter, width] of [['Judg.13', 1280], ['Josh.10', 1280], ['Acts.27', 1280], ['Luke.10', 1280], ['Luke.10', 390], ['Judg.13', 390], ['Acts.27', 390]]) {
      const runs = [];
      for (let i = 0; i < 5; i++) { await load(chapter, width < 600 ? { width, height: 844 } : {}); runs.push({ ...await openStage(), frameMs: await spin() }); }
      const ms = runs.map(r => r.ms);
      perf.push({ scene: chapter, width, ms: middle(ms), msMin: Math.min(...ms), msMax: Math.max(...ms), requests: middle(runs.map(r => r.requests)), panelRequests: middle(runs.map(r => r.panelRequests)), frameMs: middle(runs.map(r => r.frameMs)) });
      console.log(JSON.stringify(perf.at(-1)));
    }
    writeFileSync(OUT + 'perf.json', JSON.stringify(perf, null, 1) + '\n');
  }
  const errors = c.events.filter(e => e.method === 'Runtime.exceptionThrown' || e.method === 'Runtime.consoleAPICalled' && e.params.type === 'error');
  console.log('errors', errors.length);
} finally { await metrics(c, { width: 1280, height: 720 }); c.close(); }
