// 구(globe) 표시 시험. 채택하지 않은 실험의 기록이며 자동 검사에는 들어가지 않는다(판단은 RESULT.md의 구간 8).
// 사도행전 27장의 무대를 구 투영으로 바꿔, 자료 범위 밖을 가린 것과 세계 육지(Natural Earth 1:110m)를 깐 것을 나란히 찍는다.
// 세계 육지 자료는 저장소에 두지 않고 실행할 때 받아 메모리에서만 쓴다(인터넷 필요).
//   CDP_PORT=<포트> WEB_ORIGIN=http://127.0.0.1:8771 node spikes/13-map-stage/verify/globe.mjs
import * as base from '../../08-versions/verify/cdp.mjs';
import { preset, settle } from './stage-driver.mjs';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const ORIGIN = process.env.WEB_ORIGIN || 'http://127.0.0.1:8771', OUT = fileURLToPath(new URL('../shots/', import.meta.url));
const WORLD = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_110m_land.geojson';
const world = await (await fetch(WORLD)).text();
const c = await base.connect(Number(process.env.CDP_PORT || 9222)), js = code => base.evalJs(c, code);
const until = async expr => { for (let i = 0; i < 300; i++) { if (await js(`return !!(${expr})`)) return; await base.sleep(100); } throw new Error('Timeout: ' + expr); };
const shot = async (name, zoom, pitch) => {
  await js(`__antilego.terrain.map.jumpTo({ center: [27, 35], zoom: ${zoom}, pitch: ${pitch}, bearing: 0 })`);
  const drawn = await settle(c, 60000); await base.sleep(300);
  const r = await c.send('Page.captureScreenshot', { format: 'jpeg', quality: 75 });
  writeFileSync(`${OUT}globe-${name}.jpg`, Buffer.from(r.data, 'base64'));
  console.log(name, JSON.stringify(await js('const m = __antilego.terrain.map; return { projection: m.getProjection()?.type, zoom: m.getZoom(), pitch: m.getPitch(), terrain: !!m.getTerrain(), active: __antilego.terrainActive() }')), drawn);
};
await c.send('Page.enable'); await c.send('Runtime.enable');
try {
  await base.metrics(c, { width: 1280, height: 720 });
  await preset(c, 'light');
  await c.send('Page.navigate', { url: ORIGIN + '/?lab=stage#Acts.27' });
  await until('window.__antilego?.state.data?.chapter === 27');
  await js('__antilego.setPanel(true)'); await until('__antilego.terrainActive()');
  await js('__antilegoStage.open()'); await settle(c, 60000);
  // 구에서는 3D 높이를 끈다. 켜도 이 축척에서는 차이가 보이지 않고, MapLibre 5.20은 구에서 안개를 지원하지 않는다.
  await js('const m = __antilego.terrain.map; m.setMaxBounds(null); m.setMinZoom(1); m.setTerrain(null); m.setProjection({ type: "globe" })');
  await shot('mask-far', 2.6, 0); await shot('mask-near', 4, 50);
  await js(`const t = __antilego.terrain, m = t.map; t.setLook({ mask: false }); m.setTerrain(null);
    m.addSource('world', { type: 'geojson', data: ${world} });
    m.addLayer({ id: 'world', type: 'fill', source: 'world', paint: { 'fill-color': '#f6f1e7' } }, 'land');
    m.addLayer({ id: 'world-line', type: 'line', source: 'world', paint: { 'line-color': '#a08461', 'line-width': .5 } }, 'land');`);
  await shot('world-far', 2.6, 0); await shot('world-near', 4, 50);
  const warnings = [...new Set(c.events.filter(e => e.method === 'Runtime.consoleAPICalled').map(e => String(e.params.args[0]?.value)))];
  console.log('MapLibre 경고:', warnings.length ? warnings.join(' / ') : '없음');
} finally { c.close(); }
