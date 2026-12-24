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

export async function key(cdp, name, shift = false) {
  const code = { Enter: 13, Escape: 27, Tab: 9, ' ': 32 }[name];
  const data = { key: name, code: name === ' ' ? 'Space' : name, windowsVirtualKeyCode: code, modifiers: shift ? 8 : 0 };
  await cdp.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', ...data });
  if (name === 'Enter' || name === ' ') await cdp.send('Input.dispatchKeyEvent', { type: 'char', ...data, text: name === 'Enter' ? '\r' : ' ' });
  await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', ...data });
  await sleep(80);
}
