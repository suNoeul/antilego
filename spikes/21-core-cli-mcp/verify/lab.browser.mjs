// 코어가 낸 그림과 실제 웹 화면의 간단 지도를 같은 크기로 맞춰 본다. 외부망 없이 통과한다.
//  1) 구조: 점 · 연결선 · 이름의 자리와 색이 같은가  2) 그림: 화면을 찍어 픽셀로 비교해도 같은가
import { connect, evalJs, sleep } from '../../09-a11y-esv/verify/cdp.mjs';
import { createCore } from '../core.mjs';
import { parseXml } from './xml.mjs';

const ORIGIN = process.env.WEB_ORIGIN || 'http://127.0.0.1:8765';
const c = await connect(), core = createCore(), failures = []; let count = 0;
const js = code => evalJs(c, code);
const check = (value, label) => { count++; console.log(`${value ? 'PASS' : 'FAIL'} | ${label}`); if (!value) failures.push(label); };
const until = async expr => {
  for (let i = 0; i < 100; i++) { if (await js(`return !!(${expr})`)) return; await sleep(70); }
  throw new Error('Timeout: ' + expr);
};
const hex = rgb => { const m = /^rgba?\((\d+), (\d+), (\d+)/.exec(rgb); return m ? '#' + m.slice(1).map(n => Number(n).toString(16).padStart(2, '0')).join('') : rgb; };

// 웹의 #map 에서 읽은 것과 코어의 SVG 에서 읽은 것을 같은 모양으로 만든다.
const readWeb = `
  const svg = document.getElementById('map'), a = (n, ...ks) => ks.map(k => n.getAttribute(k)), css = (n, k) => getComputedStyle(n)[k];
  const all = q => [...svg.querySelectorAll(q)], r = svg.getBoundingClientRect();
  return { W: +svg.getAttribute('width'), H: +svg.getAttribute('height'), box: { x: r.x, y: r.y, width: r.width, height: r.height }, sea: css(svg.querySelector('rect'), 'fill'),
    dots: all('circle[data-place]').map(n => [...a(n, 'data-place', 'cx', 'cy', 'r'), css(n, 'fill')]),
    lines: all('line').map(n => [...a(n, 'x1', 'y1', 'x2', 'y2'), css(n, 'stroke')]),
    names: all('text').map(n => [n.textContent, ...a(n, 'x', 'y', 'text-anchor'), parseFloat(css(n, 'fontSize')), css(n, 'fill'), n.getAttribute('opacity')]),
    blobs: all('.region-blob').map(n => css(n, 'stroke')), aria: svg.getAttribute('aria-label') };`;
function readCore(source) {
  const svg = parseXml(source), kids = svg.children, a = (n, ...ks) => ks.map(k => n.attrs[k] ?? null);
  return { sea: kids.find(n => n.tag === 'rect').attrs.fill,
    dots: kids.filter(n => n.tag === 'circle').map(n => a(n, 'data-place', 'cx', 'cy', 'r', 'fill')),
    lines: kids.filter(n => n.tag === 'line').map(n => a(n, 'x1', 'y1', 'x2', 'y2', 'stroke')),
    names: kids.filter(n => n.tag === 'text').map(n => [n.text, ...a(n, 'x', 'y', 'text-anchor'), Number(n.attrs['font-size']), n.attrs.fill, n.attrs.opacity ?? null]),
    blobs: kids.filter(n => n.attrs.class === 'region-blob').map(n => n.attrs.stroke), aria: svg.attrs['aria-label'] };
}
const shoot = async box => (await c.send('Page.captureScreenshot', { format: 'png', clip: { ...box, scale: 1 } })).data;

await c.send('Runtime.enable'); await c.send('Page.enable');
await c.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 2, mobile: false });
try {
  await c.send('Page.navigate', { url: ORIGIN + '/?map=simple#Judg.13' });
  await until('window.__antilego?.state.data?.chapter === 13');
  await js('__antilego.setPanel(true, false); __antilego.setPanelW?.(620);');
  for (const [book, ch, { place = null, theme = 'light', regions = false, version = 'krv' }] of [
    ['Josh', 10, {}], ['Acts', 27, { theme: 'dark' }], ['Judg', 13, { place: 'a08174b' }], ['Gen', 12, { regions: true }],
    ['Josh', 19, { version: 'bsb', theme: 'dark' }], ['Jonah', 1, { place: 'a5f43dd' }], ['Ps', 87, {}]]) {
    const label = `${book}.${ch} ${[version, theme, place, regions && '영역'].filter(Boolean).join(' ')}`;
    await js(`
      const app = __antilego;
      if (document.documentElement.dataset.theme !== '${theme}') document.getElementById('btn-theme').click();
      if (app.curVer().id !== '${version}') await app.setVersion('${version}');
      app.setEraLayer(${regions}, false);
      app.go('${book}', ${ch}, ${JSON.stringify(place)});`);
    await until(`__antilego.state.data?.book === '${book}' && __antilego.state.data?.chapter === ${ch} && __antilego.curVer().id === '${version}' && __antilego.state.sel === ${JSON.stringify(place)}`);
    await js(`__antilego.state.view = { z: 1, px: 0, py: 0 }; __antilego.renderPanel(false); await document.fonts.ready;
      const frame = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
      await frame(); await Promise.all(document.getAnimations().map(a => a.finished.catch(() => {}))); await frame();`);   // 패널이 열리는 움직임까지 기다린다
    const web = await js(readWeb);
    const map = core.render(`${book}.${ch}`, { version, theme, regions, place, width: web.W, height: web.H, credit: false }), mine = readCore(map.svg);
    const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
    check(same(web.dots.map(d => [...d.slice(0, 4), hex(d[4])]), mine.dots), `${label}: 점 ${web.dots.length}개의 자리와 색 (${web.W}×${web.H})`);
    check(same(web.lines.map(l => [...l.slice(0, 4), hex(l[4])]), mine.lines), `${label}: 연결선 ${web.lines.length}개`);
    check(same(web.names.map(n => [...n.slice(0, 5), hex(n[5]), n[6]]), mine.names), `${label}: 이름 ${web.names.length}개의 자리, 크기, 색`);
    check(hex(web.sea) === mine.sea && same(web.blobs.map(hex), mine.blobs) && web.aria === mine.aria, `${label}: 바탕색 · 영역 ${web.blobs.length}개 · 대체 글`);

    // 웹 지도를 코어의 그림으로 바꿔 끼우고 같은 자리를 찍는다. 그림자 DOM 에 넣어 웹의 CSS 규칙이 닿지 않게 한다.
    // (<img> 로 넣으면 운영체제에 따라 글자의 자간이 달라져, 그림이 같아도 픽셀이 다를 수 있다.)
    // 코어가 일부러 다르게 한 셋은 빼고 비교한다: 지형 자료 밖을 비운 것, 영역 안내 글, 더 적은 글꼴 이름.
    const plain = map.svg.replace(/<(?:path|rect) class="no-data"[^>]*\/>\n?/g, '').replace(/<g class="era-badge"[^]*?<\/g>\n?/, '')
      .replace(/(<svg[^>]* font-family=")[^"]*/, '$1system-ui, sans-serif');
    const before = await shoot(web.box);
    await js(`
      const svg = document.getElementById('map'), host = document.createElement('div');
      const file = new DOMParser().parseFromString(${JSON.stringify(plain)}, 'image/svg+xml');
      host.id = 'core-map';
      host.style.cssText = 'all:initial;position:absolute;left:0;top:0;line-height:0';
      host.attachShadow({ mode: 'open' }).append(document.importNode(file.documentElement, true));
      svg.before(host); svg.style.visibility = 'hidden';
      await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));`);
    const after = await shoot(web.box);
    const diff = await js(`
      document.getElementById('core-map').remove(); document.getElementById('map').style.visibility = '';
      const read = async b64 => { const b = await createImageBitmap(await (await fetch('data:image/png;base64,' + b64)).blob());
        const k = new OffscreenCanvas(b.width, b.height).getContext('2d'); k.drawImage(b, 0, 0); return k.getImageData(0, 0, b.width, b.height); };
      const [p, q] = [await read(${JSON.stringify(before)}), await read(${JSON.stringify(after)})];
      let off = 0, ink = 0;
      for (let i = 0; i < p.data.length; i += 4) {
        const d = Math.max(...[0, 1, 2].map(k => Math.abs(p.data[i + k] - q.data[i + k])));
        if (d > 24) off++;
        if (Math.max(...[0, 1, 2].map(k => Math.abs(p.data[i + k] - p.data[k]))) > 24) ink++;
      }
      return { size: p.width + 'x' + p.height, same: p.width === q.width && p.height === q.height, off, ink, total: p.data.length / 4 };`);
    check(diff.same && diff.ink > 0 && diff.off <= diff.total * .0005, `${label}: 화면을 찍어 비교 — 다른 픽셀 ${diff.off}/${diff.total} (${(diff.off / diff.total * 100).toFixed(3)}%)`);
  }
  // 만든 파일은 혼자서도 열린다(웹의 CSS 도 글꼴 파일도 없이 <img> 로).
  const alone = await js(`const img = new Image(); img.src = 'data:image/svg+xml,' + encodeURIComponent(${JSON.stringify(core.render('Acts.27', { theme: 'dark' }).svg)});
    await img.decode(); return [img.naturalWidth, img.naturalHeight];`);
  check(alone.join('×') === '640×480', '그림 파일이 혼자서도 열림');
  // 일부러 다르게 한 곳: 출처가 위치를 모른다고 본 지명은 웹에는 점이 있고 코어에는 없다.
  await js(`__antilego.go('Ezek', 28, null)`); await until(`__antilego.state.data?.book === 'Ezek'`);
  const drawn = await js(`return __antilego.scene().others.join()`), mine = core.render('Ezek.28').places.map(p => p.id);
  check(['af3daeb', ''].includes(drawn.split(',').filter(id => !mine.includes(id)).join()), '웹에만 있는 점은 에덴(위치를 모르는 곳)뿐');
  console.log(`Core browser: ${count - failures.length}/${count} PASS`);
  if (failures.length) process.exitCode = 1;
} finally {
  await js('localStorage.clear()').catch(() => {});             // 같은 브라우저를 쓰는 다른 검사에 설정을 남기지 않는다
  await c.send('Emulation.clearDeviceMetricsOverride').catch(() => {});
  c.close();
}
