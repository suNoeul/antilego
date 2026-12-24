// 무대 검사용 CDP 드라이버. 외부망으로 나가지 않는다.
// 지형 타일(tiles.mapterhorn.com)은 Node에서 만든 가짜 Terrarium PNG로 대신해 지형 지도를 실제로 띄운다.
import * as base from '../../08-versions/verify/cdp.mjs';
import { deflateSync, crc32 } from 'node:zlib';
export const { evalJs, sleep, clickSel, metrics, shot } = base;
export const ORIGIN = process.env.WEB_ORIGIN || 'http://127.0.0.1:8765';

function png(size, pixel) {
  const stride = size * 3 + 1, raw = Buffer.alloc(size * stride);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) raw.set(pixel(x, y), y * stride + 1 + x * 3);
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type, 'latin1'), data]), out = Buffer.alloc(body.length + 8);
    out.writeUInt32BE(data.length, 0); body.copy(out, 4); out.writeUInt32BE(crc32(body) >>> 0, body.length + 4);
    return out;
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(size, 0); head.writeUInt32BE(size, 4); head[8] = 8; head[9] = 2; // 8비트 RGB
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head),
    chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
// Terrarium 부호화: 높이(m) = R×256 + G + B÷256 − 32768. 100~500m의 완만한 굴곡을 만든다.
export const demHeight = (x, y) => 300 + 200 * Math.sin(x / 9) * Math.cos(y / 7);
const DEM_TILE = png(64, (x, y) => { const v = Math.round(demHeight(x, y)) + 32768; return [v >> 8, v & 255, 0]; }).toString('base64');

export async function connect() {
  const cdp = await base.connect(Number(process.env.CDP_PORT || 9222));
  cdp.dem = 0;
  await cdp.send('Network.enable');
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  await cdp.send('Page.navigate', { url: 'about:blank' });
  await cdp.send('Storage.clearDataForOrigin', { origin: ORIGIN, storageTypes: 'all' });
  cdp.on(async m => {
    if (m.method !== 'Fetch.requestPaused') return;
    const { requestId, request } = m.params;
    try {
      const url = new URL(request.url);
      if (!/^https?:$/.test(url.protocol) || ['127.0.0.1', 'localhost'].includes(url.hostname)) {
        await cdp.send('Fetch.continueRequest', { requestId }); return;
      }
      const dem = url.hostname === 'tiles.mapterhorn.com';
      if (dem) cdp.dem++;
      await cdp.send('Fetch.fulfillRequest', { requestId, responseCode: 200, responseHeaders: [
        { name: 'Content-Type', value: dem ? 'image/png' : 'text/css' },
        { name: 'Access-Control-Allow-Origin', value: '*' },
        { name: 'Cache-Control', value: 'no-store' },
      ], body: dem ? DEM_TILE : '' });
    } catch { /* 이미 끝난 요청 */ }
  });
  await cdp.send('Fetch.enable', { patterns: [{ urlPattern: '*', requestStage: 'Request' }] });
  return cdp;
}

// 앱을 열기 전에 테마를 정하고 패널을 닫아 둔다. 처음 테마는 운영체제 설정을 따르고, 지형을 만드는 도중에 테마를 바꾸면
// 지도가 앞의 색으로 남기 때문이다(기본 terrain.js의 동작, RESULT.md의 '알려진 한계').
export async function preset(cdp, theme) {
  await cdp.send('Page.navigate', { url: ORIGIN + '/data/attribution.json' });
  for (let i = 0; i < 200; i++) {
    if (await base.evalJs(cdp, `return location.pathname === '/data/attribution.json' && document.readyState === 'complete'`).catch(() => false)) break;
    await base.sleep(50);
  }
  await base.evalJs(cdp, `localStorage.setItem('theme', '${theme}'); localStorage.setItem('panel', '0')`);
}

// 지도가 멈추고 타일까지 다 그려질 때까지 기다린다. CI 러너는 소프트웨어로 그려서 로컬보다 몇 배 느리다.
// 그래서 정해진 시간만 기다리지 않고, 조건이 참이 될 때까지 되풀이해서 본다. 끝내 멈춘 타일이 있으면 false를 준다.
export const settle = (cdp, limit = 30000) => base.evalJs(cdp, `const m = window.__antilego?.terrain?.map; if (!m) return false;
  const end = performance.now() + ${limit};
  for (;;) {
    await new Promise(done => { const over = () => { clearTimeout(timer); m.off('idle', over); done(); }, timer = setTimeout(over, 500);
      m.on('idle', over); m.triggerRepaint(); });
    if (!m.isMoving() && m.loaded()) return true;
    if (performance.now() > end) return false;
  }`);

// 지도의 좌표들이 화면에서 무슨 색으로 보이는지 읽는다([r, g, b]). 스크린샷을 페이지 안에서 다시 풀어 본다.
// 지명 표지와 범례가 그 자리를 덮지 않게 찍는 동안만 숨긴다.
export async function colorsAt(cdp, places) {
  await base.evalJs(cdp, `const s = document.createElement('style'); s.id = 'probe-bare'; s.textContent = '.maplibregl-marker, .maplibregl-marker *, .stage-legend { visibility: hidden !important }';
    document.head.append(s); await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));`);
  const { data } = await cdp.send('Page.captureScreenshot', { format: 'png' });
  await base.evalJs(cdp, `document.getElementById('probe-bare').remove()`);
  return base.evalJs(cdp, `const m = __antilego.terrain.map, r = m.getCanvas().getBoundingClientRect();
    const img = new Image(); img.src = 'data:image/png;base64,${data}'; await img.decode();
    const k = document.createElement('canvas'); k.width = img.width; k.height = img.height;
    const g = k.getContext('2d'); g.drawImage(img, 0, 0);
    return ${JSON.stringify(places)}.map(at => { const p = m.project(at);
      return [...g.getImageData(Math.round(p.x + r.left), Math.round(p.y + r.top), 1, 1).data].slice(0, 3); });`);
}
export const nearColor = (a, b, gap = 6) => a.every((v, i) => Math.abs(v - b[i]) <= gap);

export async function key(cdp, name, shift = false) {
  const code = { Enter: 13, Escape: 27, Tab: 9, ' ': 32 }[name];
  const data = { key: name, code: name === ' ' ? 'Space' : name, windowsVirtualKeyCode: code, modifiers: shift ? 8 : 0 };
  await cdp.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', ...data });
  if (name === 'Enter' || name === ' ') await cdp.send('Input.dispatchKeyEvent', { type: 'char', ...data, text: name === 'Enter' ? '\r' : ' ' });
  await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', ...data });
  await sleep(80);
}
