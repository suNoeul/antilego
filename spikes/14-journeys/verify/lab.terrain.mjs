// 여정 따라 읽기: 실제 지형 타일이 필요한 검사. `run.mjs --terrain` 일 때만 돈다(인터넷 필요).
// 지도 타일(tiles.mapterhorn.com)만 실제 네트워크로 보내고, 그 밖의 외부 요청은 빈 응답으로 바꾼다.
import { readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import * as base from '../../08-versions/verify/cdp.mjs';
const { evalJs, sleep, clickSel, metrics } = base;
const ORIGIN = process.env.WEB_ORIGIN || 'http://127.0.0.1:8772';
const data = id => JSON.parse(readFileSync(new URL(`../../../web/data/lab/journey/${id}.json`, import.meta.url), 'utf8'));
const c = await base.connect(Number(process.env.CDP_PORT || 9222)), failures = []; let count = 0;
const js = code => evalJs(c, code);
const check = (value, label) => { count++; console.log(`${value ? 'PASS' : 'FAIL'} | ${label}`); if (!value) failures.push(label); };
const until = async (expr, label = expr, tries = 300) => {
  for (let i = 0; i < tries; i++) { if (await js(`return !!(${expr})`)) return true; await sleep(80); }
  check(false, '시간 초과: ' + label); return false;
};
const shot = async name => { if (process.env.SHOTS_DIR) await base.shot(c, join(process.env.SHOTS_DIR, basename(name))); };
// 지도가 멈추고 타일까지 다 그려질 때까지
const settle = () => js(`const m = __antilego.terrain?.map; if (!m) return; await new Promise(done => {
  const timer = setTimeout(done, 12000); m.once('idle', () => { clearTimeout(timer); done(); }); m.triggerRepaint(); });`);
const arrived = (j, n) => {
  const [book, ch, v] = j.scenes[n].ref;
  return until(`__labJourney.J.active?.i === ${n} && !__labJourney.J.pending && __antilego.state.data?.book === "${book}"`
    + ` && __antilego.state.data?.chapter === ${ch} && document.querySelector(".journey-verse")?.dataset.v === "${v}"`, `${j.id} 장면 ${n + 1} 도착`);
};
const camera = () => js(`const m = __antilego.terrain.map, p = m.getCenter(); return { lon: p.lng, lat: p.lat, zoom: m.getZoom(), pitch: m.getPitch(), bearing: m.getBearing() }`);
const near = (a, b, eps) => Math.abs(a - b) <= eps;
let loads = 0;
const go = async path => {
  await c.send('Page.navigate', { url: 'about:blank' }); await sleep(80);
  await c.send('Page.navigate', { url: ORIGIN + path.replace('#', `&n=${++loads}#`) });
  await until('window.__antilego?.state.data && document.querySelectorAll("#verses .verse").length', path);
};
// 지형 지도와 여정이 모두 준비된 상태
const ready = async () => {
  await js('__antilego.setPanel(true)');
  const ok = await until('__antilego.terrainActive()', '실제 타일로 지형 지도 준비');
  await until('window.__labJourney?.J.ready && __labJourney.J.hooks.start', '여정 목록·지도 준비');
  return ok;
};
const HELPERS = `window.__t = {
  // 화면에 보이는 번호마다 [장소, 가운데 x, 가운데 y] (지도 상자 기준)
  marks() { const b = __antilego.terrain.map.getContainer().getBoundingClientRect();
    return [...document.querySelectorAll('.journey-mark')].filter(m => getComputedStyle(m).display !== 'none').map(m => {
      const r = m.getBoundingClientRect(); return [m.dataset.place, r.left + r.width / 2 - b.left, r.top + r.height / 2 - b.top, r.width]; }); },
  at(id) { const p = __antilego.state.places[id], q = __antilego.terrain.map.project([p.lon, p.lat]); return [q.x, q.y]; },
  // 밀리거나 가장자리에서 당겨질 수 있는 표시를 빼고, 표시가 지도의 제자리에서 벗어난 거리의 최댓값
  drift(ids) { const c = __antilego.terrain.map.getContainer(), w = c.clientWidth, h = c.clientHeight;
    return Math.max(0, ...__t.marks().filter(([id]) => ids.includes(id)).map(([id, x, y, mw]) => { const [px, py] = __t.at(id);
      return px < mw / 2 + 10 || px > w - mw / 2 - 10 || py < 20 || py > h - 20 ? 0 : Math.hypot(px - x, py - y); })); },
  watch(ids) { const m = __antilego.terrain.map, log = []; const f = () => log.push(__t.drift(ids)); m.on('render', f);
    return () => { m.off('render', f); return { frames: log.length, max: Math.max(0, ...log) }; }; },
  // 함께 보여야 할 곳: 지금 장면과, 앞뒤로 가장 가까운 다른 곳
  around() { const a = __labJourney.J.active, S = a.j.scenes, on = k => S[k] && S[k].map !== 'none', cur = on(a.i) ? S[a.i].place : null, out = cur ? [cur] : [];
    for (const d of [-1, 1]) for (let k = a.i + d; k >= 0 && k < S.length; k += d) if (on(k) && S[k].place !== cur) { if (!out.includes(S[k].place)) out.push(S[k].place); break; }
    return out; },
  // 그 가운데 번호가 지도 안에 온전히 보이지 않는 곳
  missing() { const c = __antilego.terrain.map.getContainer(), w = c.clientWidth, h = c.clientHeight, seen = __t.marks();
    return __t.around().filter(id => { const m = seen.find(x => x[0] === id); return !m || m[1] - m[3] / 2 < 3 || m[1] + m[3] / 2 > w - 3 || m[2] < 12 || m[2] > h - 12; }); },
  // 함께 보일 곳들이 이루는 상자의 한가운데(메르카토르)와 지금 지도 한가운데의 거리(px)
  offset() { const m = __antilego.terrain.map, P = __antilego.state.places, ids = __t.around(), Y = lat => Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360));
    const lon = ids.map(i => P[i].lon), lat = ids.map(i => Y(P[i].lat)), mid = a => (Math.min(...a) + Math.max(...a)) / 2, k = 512 * 2 ** m.getZoom() / (2 * Math.PI), q = m.getCenter();
    return [(mid(lon) - q.lng) * Math.PI / 180 * k, (Y(q.lat) - mid(lat)) * k]; },
  overlap() { const rect = s => [...document.querySelectorAll(s)].filter(m => getComputedStyle(m).display !== 'none').map(m => m.getBoundingClientRect());
    const all = [...rect('.journey-mark'), ...rect('.journey-label')], hit = (a, b) => a.left < b.right - .5 && b.left < a.right - .5 && a.top < b.bottom - .5 && b.top < a.bottom - .5;
    return all.some((a, i) => all.slice(i + 1).some(b => hit(a, b))); },
};`;

c.on(async e => {
  if (e.method !== 'Fetch.requestPaused') return;
  const { requestId, request } = e.params, host = new URL(request.url).hostname;
  if (host === 'tiles.mapterhorn.com' || host === '127.0.0.1') await c.send('Fetch.continueRequest', { requestId });
  else await c.send('Fetch.fulfillRequest', { requestId, responseCode: 200, responseHeaders: [{ name: 'Content-Type', value: 'text/css' }], body: '' });
});
await c.send('Network.enable'); await c.send('Page.enable'); await c.send('Runtime.enable');
try {
  await c.send('Fetch.enable', { patterns: [{ urlPattern: 'https://*' }] });
  await c.send('Page.navigate', { url: 'about:blank' }); await sleep(100);
  await c.send('Storage.clearDataForOrigin', { origin: ORIGIN, storageTypes: 'all' });
  await c.send('Runtime.discardConsoleEntries'); c.events.length = 0;
  await metrics(c, { width: 1280, height: 800 });
  const samson = data('samson'), elijah = data('elijah'), SURE = ['a08174b', 'ac87d4c', 'aa8edd2'];   // 소라·아스글론·가사: 서로 멀어 밀리지 않는다

  // 1) 지형 지도 위의 표시 층
  await go('/?lab=journey#Judg.13'); await js('if (document.documentElement.dataset.theme !== "light") document.getElementById("btn-theme").click()');
  check(await ready(), '실제 타일로 지형 지도 준비'); await js(HELPERS); await settle();
  const style = () => js('const s = __antilego.terrain.map.getStyle(); return [s.layers.map(l => l.id).join(), Object.keys(s.sources).join()].join("|")');
  const styleBefore = await style(), home = await camera();
  await js('__labJourney.start("samson", 0)'); await arrived(samson, 0); await settle();
  check(await js(`const box = __antilego.terrain.map.getCanvasContainer(), marks = [...document.querySelectorAll('#map-wrap .journey-mark')];
    return marks.map(m => m.dataset.place).join() === 'a08174b,ab3fd96,ac87d4c,a339971,aa8edd2' && marks.every(m => box.contains(m))
      && document.querySelector('.journey-mark.is-current')?.dataset.place === 'a08174b'`), '번호 다섯 개가 지형 지도 안에 있고 지금 장면이 강조됨');
  check(await js(`const base = [...document.querySelectorAll('.terrain-label:not(.is-region)')];
    return base.length > 0 && base.every(b => getComputedStyle(b).visibility === 'hidden' && getComputedStyle(b.firstChild).visibility === 'hidden')`), '여정 중에는 기본 지명 표지를 감춤');
  check(await style() === styleBefore, '지형 지도에 소스·레이어를 더하지 않음');

  // 2) 확대·이동·기울이기·회전을 따라온다. 지도를 그린 바로 그 순간의 위치를 프레임마다 잰다.
  await js('__labJourney.open(3)'); await arrived(samson, 3); await settle();
  const follow = async (label, act) => {
    await js(`window.__stop = __t.watch(${JSON.stringify(SURE)})`); await act();
    await until('!__antilego.terrain.map.isMoving()', label); await sleep(120);
    const r = await js('return __stop()');
    check(r.frames >= 8 && r.max <= .6, `${label}: 표시가 지도와 같은 프레임에 제자리로 옴 (프레임 ${r.frames}, 최대 어긋남 ${r.max.toFixed(2)}px)`);
  };
  const ease = options => () => js(`__antilego.terrain.map.easeTo({ ...${JSON.stringify(options)}, duration: 500 })`);
  await follow('확대', ease({ zoom: 9.1 }));
  await follow('축소', ease({ zoom: 7.6 }));
  await follow('이동', ease({ center: [34.95, 31.5] }));
  await follow('기울이기', ease({ pitch: 50 }));
  await follow('회전', ease({ bearing: 40 }));
  check(await js(`const base = __antilego.terrain.markers.filter(m => ${JSON.stringify(SURE)}.includes(m.id)), b = __antilego.terrain.map.getContainer().getBoundingClientRect();
    return base.length > 0 && base.every(m => { const r = m.el.getBoundingClientRect(), mine = __t.marks().find(x => x[0] === m.id);
      return mine && Math.hypot(r.left + r.width / 2 - b.left - mine[1], r.top + r.height / 2 - b.top - mine[2]) < 1.5; })`), '기울이고 돌린 상태에서 기본 지도의 표지(MapLibre Marker)와 같은 자리');
  await follow('되돌리기', ease({ pitch: 0, bearing: 0, zoom: 8.4, center: [34.8, 31.65] }));
  const middle = await js('const r = __antilego.terrain.map.getContainer().getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height * .35]');
  await follow('마우스로 끌기', async () => {
    await c.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: middle[0], y: middle[1], button: 'left', buttons: 1, clickCount: 1 });
    for (let i = 1; i <= 20; i++) { const k = i <= 10 ? i : 20 - i; await c.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: middle[0] + k * 6, y: middle[1] + k * 4, button: 'left', buttons: 1 }); await sleep(16); }
    await c.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: middle[0], y: middle[1], button: 'left', clickCount: 1 });
  });
  const zoomed = await js(`const z = __antilego.terrain.map.getZoom(), r = document.querySelector('.journey-mark[data-place="ac87d4c"]').getBoundingClientRect(); return [z, r.left + r.width / 2, r.top + r.height / 2]`);
  for (let i = 0; i < 5; i++) { await c.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: zoomed[1], y: zoomed[2], deltaX: 0, deltaY: -60 }); await sleep(40); }
  await until('!__antilego.terrain.map.isMoving()', '휠 확대'); await sleep(150);
  check((await camera()).zoom > zoomed[0] + .2, '번호 위에서 굴린 휠도 지도를 확대함');

  // 3) 기울이면 화면 아래쪽 너머의 먼 곳은 카메라 뒤에 놓인다. 그쪽으로 가는 선이 위로 뒤집히지 않아야 한다.
  await js('__labJourney.start("elijah", 5)'); await arrived(elijah, 5); await settle();
  await js('const p = __antilego.state.places.ae0bf4a; __antilego.terrain.map.jumpTo({ center: [p.lon, p.lat], zoom: 10.5, pitch: 55, bearing: 0 })'); await settle();
  const south = await js(`const k = [...document.querySelectorAll('.journey-leg')].map(p => p.style.display === 'none' ? null : p.getAttribute('d').match(/-?[\\d.]+/g).map(Number));
    const legs = __labJourney.J.active.j.scenes, h = __antilego.terrain.map.getContainer().clientHeight; const last = k.at(-1);
    return { raw: __t.at('ad2f6c2')[1], h, last, mark: __t.marks().some(m => m[0] === 'ad2f6c2') }`);
  check(south.raw < 0 && south.last && south.last[5] > south.h && !south.mark, `이스르엘에서 브엘세바(남쪽, 카메라 뒤)로 가는 선이 아래로 나감 (투영값 y ${Math.round(south.raw)} → 선 끝 y ${Math.round(south.last?.[5])})`);

  // 4) 장면 사이의 카메라 이동
  await js('__labJourney.finish(false)'); await js('__antilego.terrain.map.jumpTo({ pitch: 0, bearing: 0 })');
  // 장이 바뀌는 먼 이동(행 13:6 바보 → 14:20 더베). 기본 지도는 장이 바뀌면 시점을 그 장의 범위로 되돌린다.
  // 그 화면이 끼어들지 않고, 떠난 자리에서 도착할 자리까지 한 줄로 이어서 움직여야 한다.
  const paul = data('paul-1');
  await js('__labJourney.start("paul-1", 3)'); await arrived(paul, 3); await until('!__antilego.terrain.map.isMoving()', '바보'); await settle();
  const leaving = await camera();
  await js(`window.__path = []; const m = __antilego.terrain.map; window.__rec = () => { const q = m.getCenter(); __path.push([q.lng, q.lat, m.getZoom()]); }; m.on('render', __rec)`);
  await js('__labJourney.open(8)'); await arrived(paul, 8);
  check(await js('return __antilego.terrain.map.isMoving()'), '장이 바뀌는 장면: 도착하는 순간 카메라가 움직이는 중');
  await until('!__antilego.terrain.map.isMoving()', '이동 끝'); await settle();
  const path = await js('__antilego.terrain.map.off("render", __rec); return __path'), landed = await camera();
  const merc = (lon, lat) => [lon / 360, -Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360)) / (2 * Math.PI)];
  const A = merc(leaving.lon, leaving.lat), B = merc(landed.lon, landed.lat), L = Math.hypot(B[0] - A[0], B[1] - A[1]);
  const track = path.map(([lon, lat, z]) => { const q = merc(lon, lat), k = 512 * 2 ** z, ux = (B[0] - A[0]) / L, uy = (B[1] - A[1]) / L, dx = q[0] - A[0], dy = q[1] - A[1];
    return { along: (dx * ux + dy * uy) / L, off: Math.abs(dx * uy - dy * ux) * k }; });
  check(path.length >= 15 && track[0].along < .05 && track.at(-1).along > .999 && track.every((t, i) => t.off < 3 && (!i || t.along >= track[i - 1].along - 1e-3)),
    `떠난 자리에서 도착할 자리까지 끊기지 않고 이어짐 (프레임 ${path.length}, 길에서 벗어난 최대 ${Math.max(...track.map(t => t.off)).toFixed(1)}px)`);
  check((await js('return __t.missing()')).length === 0 && near(landed.pitch, 0, .01), '도착: 앞·지금·다음 장면의 번호가 지도 안에 온전히 보임');
  await js('__labJourney.finish(false)'); await js('__labJourney.start("samson", 3)'); await arrived(samson, 3); await until('!__antilego.terrain.map.isMoving()', '아스글론');
  // 기울기와 방향은 장이 바뀌어도 유지한다.
  await js('__antilego.terrain.map.jumpTo({ pitch: 48, bearing: 25 })'); await js('__labJourney.step(1)'); await arrived(samson, 4);
  await until('!__antilego.terrain.map.isMoving()', '기울인 채 이동'); await js('__labJourney.step(1)'); await arrived(samson, 5);
  await until('!__antilego.terrain.map.isMoving()', '기울인 채 이동'); await settle();
  const tilted = await camera();
  check(near(tilted.pitch, 48, .5) && near(tilted.bearing, 25, .5) && (await js('return __t.missing()')).length === 0, `기울인 채 다음 장으로 넘겨도 기울기 ${Math.round(tilted.pitch)}°·방향 ${Math.round(tilted.bearing)}° 유지, 번호 보임`);
  await js('__antilego.terrain.map.jumpTo({ pitch: 0, bearing: 0 })');
  // 이동 중에 다시 넘기면 마지막 장면으로 간다.
  await js('__labJourney.step(-1)'); await arrived(samson, 4); await js('__labJourney.step(1)'); await js('__labJourney.step(1)'); await arrived(samson, 6);
  await until('!__antilego.terrain.map.isMoving()', '연속으로 넘기기'); await settle();
  check((await js('return __t.missing()')).length === 0 && await js('return document.querySelector(".journey-mark.is-current")?.dataset.place === "aa8edd2"'), '이동 중에 연달아 넘겨도 마지막 장면(가사)에 도착');
  await shot('journey-terrain-light.png');
  // 여정마다 실제로 날아서: 첫 장면 → 마지막 장면 → 가운데 장면
  const index = data('index');
  for (const entry of index.journeys) {
    const j = data(entry.id), last = j.scenes.length - 1, mid = Math.floor(last / 2);
    await js(`__labJourney.start("${j.id}", 0)`); await arrived(j, 0); await until('!__antilego.terrain.map.isMoving()', j.id);
    const bad = [];
    for (const n of [last, mid]) {
      await js(`__labJourney.open(${n})`); await arrived(j, n); await until('!__antilego.terrain.map.isMoving()', `${j.id} ${n + 1}`); await sleep(60);
      if ((await js('return __t.missing()')).length) bad.push(n + 1);
    }
    check(!bad.length, `${j.title}: 장면 1 → ${last + 1} → ${mid + 1}로 날아가 앞·지금·다음 장면이 보임${bad.length ? ` (안 보임: ${bad})` : ''}`);
  }

  // 5) 움직임 줄이기: 날지 않고 바로 바뀐다. 모든 여정의 모든 장면이 올바른 곳을 비춘다.
  await c.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  let scenes = 0, moving = 0; const wrong = [], crowded = [];
  for (const entry of index.journeys) {
    const j = data(entry.id);
    await js(`__labJourney.start("${j.id}", 0)`);
    for (let n = 0; n < j.scenes.length; n++) {
      if (n) await js('__labJourney.step(1)');
      await arrived(j, n); scenes++;
      if (await js('return __antilego.terrain.map.isMoving()')) moving++;
      await js('await new Promise(r => { __antilego.terrain.map.once("render", () => requestAnimationFrame(r)); __antilego.terrain.map.triggerRepaint(); })');
      const r = await js('return { missing: __t.missing(), off: __t.offset(), overlap: __t.overlap(), h: __antilego.terrain.map.getContainer().clientHeight }');
      // 지도의 한가운데 = 앞·지금·다음 장면의 한가운데(아래쪽 단추를 피해 조금 위로). 멀리 다른 곳을 비추면 여기서 걸린다.
      if (r.missing.length || Math.abs(r.off[0]) > 6 || Math.abs(r.off[1]) > r.h * .15) wrong.push(`${j.id} ${n + 1}`);
      if (r.overlap) crowded.push(`${j.id} ${n + 1}`);
    }
  }
  check(scenes === index.journeys.reduce((a, e) => a + e.scenes, 0) && moving === 0, `움직임 줄이기: ${scenes}장면 모두 이동 없이 바로 바뀜`);
  check(wrong.length === 0, `모든 장면에서 지도가 앞·지금·다음 장면을 비춤 (어긋남: ${wrong.join(', ') || '없음'})`);
  check(crowded.length === 0, `번호·이름표끼리 겹치지 않음 (겹침: ${crowded.join(', ') || '없음'})`);
  await c.send('Emulation.setEmulatedMedia', { features: [] });

  // 6) 지도 상자가 다른 곳으로 옮겨지면(큰 지도) 표시 층도 함께 간다.
  await js('__labJourney.start("samson", 3)'); await arrived(samson, 3); await until('!__antilego.terrain.map.isMoving()', '이동 끝');
  await js(`const box = document.createElement('div'); box.id = 'elsewhere'; box.style.cssText = 'position:fixed;inset:40px;z-index:99;background:#fff'; document.body.append(box);
    const node = __antilego.terrain.map.getContainer(); window.__back = node.parentElement; node.style.cssText = 'position:absolute;inset:0;opacity:1'; box.append(node); __antilego.terrain.resize();`); await settle();
  check(await js(`const box = document.getElementById('elsewhere'), big = __antilego.terrain.map.getContainer();
    return big.clientWidth > 900 && box.querySelectorAll('.journey-mark').length === 5 && !!box.querySelector('.journey-badge') && __t.drift(${JSON.stringify(SURE)}) < .6 && __t.missing().length === 0`), '지도를 크게 옮겨도 번호·선·안내가 함께 가고 제자리에 있음');
  await js(`const node = __antilego.terrain.map.getContainer(); node.style.cssText = ''; __back.insertBefore(node, document.getElementById('era-badge')); document.getElementById('elsewhere').remove(); __antilego.terrain.resize();`); await settle();
  check(await js(`return !!document.querySelector('#map-wrap > .journey-badge') && __t.drift(${JSON.stringify(SURE)}) < .6`), '돌려놓으면 패널 지도에 다시 맞음');

  // 7) 간단 지도로 바꿨다가 돌아오기
  await clickSel(c, '#map-mode'); await until('document.querySelector("#map-wrap > .journey-layer .journey-mark.is-current")', '간단 지도로 전환');
  await sleep(150);
  check(await js(`const m = document.querySelector('.journey-mark.is-current').getBoundingClientRect(), b = document.getElementById('map').getBoundingClientRect();
    return !__antilego.terrainActive() && m.left >= b.left && m.right <= b.right && m.top >= b.top && m.bottom <= b.bottom`), '간단 지도로 바꾸면 표시 층이 옮겨 가고 지금 장면이 보임');
  await clickSel(c, '#map-mode'); await until('__antilego.terrainActive()', '지형 지도로 복귀'); await settle();
  check(await js('return __antilego.terrain.map.getCanvasContainer().contains(document.querySelector(".journey-mark.is-current")) && __t.missing().length === 0'), '지형 지도로 돌아와도 지금 장면에 맞춰짐');

  // 8) 어두운 화면
  await js('document.getElementById("btn-theme").click()'); await settle();
  check(await js(`return document.documentElement.dataset.theme === 'dark' && __antilego.terrainActive() && __t.drift(${JSON.stringify(SURE)}) < .6`), '어두운 화면에서도 같은 자리');
  await shot('journey-terrain-dark.png');
  await js('document.getElementById("btn-theme").click()'); await settle();

  // 9) 읽던 곳으로: 표시를 걷고 떠날 때의 시점으로
  await js('__labJourney.finish(false)'); await js('if (!document.getElementById("reading-return").hidden) document.getElementById("reading-return").click()');
  await until('!__labJourney.J.active && document.getElementById("reading-return").hidden && __antilego.state.data?.chapter === 13', '읽던 곳으로'); await settle();
  const back = await camera();
  check(await js(`const base = [...document.querySelectorAll('.terrain-label:not(.is-region)')];
    return !document.querySelector('.journey-layer, .journey-badge') && base.length > 0 && base.some(b => getComputedStyle(b).visibility === 'visible')`), '읽던 곳으로: 표시를 걷고 기본 지명 표지 복원');
  check(near(back.lon, home.lon, 1e-4) && near(back.lat, home.lat, 1e-4) && near(back.zoom, home.zoom, 1e-3), '읽던 곳으로: 떠나기 전 지도 시점으로 복귀');

  // 10) 모바일 폭
  await metrics(c, { width: 390, height: 844, mobile: true });
  await go('/?lab=journey#Acts.13'); await ready(); await js(HELPERS);
  await js('__labJourney.start("paul-1", 5)'); await arrived(paul, 5); await until('!__antilego.terrain.map.isMoving()', '모바일 이동'); await settle();
  check(await js('return document.documentElement.scrollWidth <= innerWidth && __t.missing().length === 0 && __t.marks().length >= 3'), '모바일: 가로 넘침 없고 앞·지금·다음 장면이 지도 안에 보임');
  await shot('journey-terrain-mobile.png');
  await metrics(c, { width: 1280, height: 800 });

  const errors = c.events.filter(e => e.method === 'Runtime.exceptionThrown' || e.method === 'Runtime.consoleAPICalled' && e.params.type === 'error');
  const warned = c.events.filter(e => e.method === 'Runtime.consoleAPICalled' && e.params.type === 'warning' && JSON.stringify(e.params.args).includes('[lab]'));
  check(errors.length === 0 && warned.length === 0, `JS 예외·console.error ${errors.length}건, 여정 경고 ${warned.length}건`);
  if (errors.length || warned.length) console.log(JSON.stringify([...errors, ...warned]).slice(0, 2000));
  await js('localStorage.clear()').catch(() => {});
  console.log(`Journey terrain: ${count - failures.length}/${count} PASS`);
  if (failures.length) process.exitCode = 1;
} finally { await c.send('Fetch.disable').catch(() => {}); c.close(); }
