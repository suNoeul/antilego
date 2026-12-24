// 여정 따라 읽기 브라우저 검사. 외부망 없이 돈다(간단 지도). 전용 Chrome은 run.mjs 가 띄운다.
import { readFileSync } from 'node:fs';
import { connect, evalJs, sleep, clickSel, metrics, mockFetch, clearMocks, key, shot } from '../../09-a11y-esv/verify/cdp.mjs';
const ORIGIN = process.env.WEB_ORIGIN || 'http://127.0.0.1:8772';
const data = id => JSON.parse(readFileSync(new URL(`../../../web/data/lab/journey/${id}.json`, import.meta.url), 'utf8'));
const index = data('index');
const c = await connect(), failures = []; let count = 0;
const js = code => evalJs(c, code);
const check = (value, label) => { count++; console.log(`${value ? 'PASS' : 'FAIL'} | ${label}`); if (!value) failures.push(label); };
const until = async (expr, label = expr) => {
  for (let i = 0; i < 140; i++) { if (await js(`return !!(${expr})`)) return true; await sleep(70); }
  check(false, '시간 초과: ' + label); return false;
};
let loads = 0;
const go = async path => {
  // 주소의 # 뒤만 다르면 새로 불러오지 않으므로, 매번 다른 질의를 붙여 처음부터 불러온다.
  await c.send('Page.navigate', { url: ORIGIN + path.replace('#', `&n=${++loads}#`) });
  await until('window.__antilego?.state.data && document.querySelectorAll("#verses .verse").length', path);
};
const ready = () => until('window.__labJourney?.J.ready && __labJourney.J.hooks.start', '여정 목록·지도 준비');
// 장면 n(0부터)에 도착했는가: 장·절 표시·대기 상태까지 본다.
const arrived = (j, n) => {
  const [book, ch, v] = j.scenes[n].ref;
  return until(`__labJourney.J.active?.i === ${n} && !__labJourney.J.pending && __antilego.state.data?.book === "${book}"`
    + ` && __antilego.state.data?.chapter === ${ch} && document.querySelector(".journey-verse")?.dataset.v === "${v}"`, `${j.id} 장면 ${n + 1} 도착`);
};
const still = () => until('!__labJourney.J.cam.moving', '지도 이동 끝');
// 표시가 지도 안쪽에 잘리지 않고 온전히 보이는가
const markInside = place => js(`const m = document.querySelector('.journey-mark[data-place="${place}"]');
  if (!m || getComputedStyle(m).display === "none") return false;
  const r = m.getBoundingClientRect(), b = document.getElementById("map").getBoundingClientRect();
  return r.left >= b.left + 3 && r.right <= b.right - 3 && r.top >= b.top + 3 && r.bottom <= b.bottom - 3`);
// 다음 장면으로 넘기고, 도착한 바로 그 순간에 지도가 움직이는 중인지 돌려준다.
const stepAndWatch = d => js(`__labJourney.step(${d}); return await new Promise(done => { const t0 = performance.now(); const tick = () => {
  if (!__labJourney.J.pending) return done(__labJourney.J.cam.moving);
  if (performance.now() - t0 > 9000) return done(null); requestAnimationFrame(tick); }; tick(); })`);
const text = sel => js(`return document.querySelector(${JSON.stringify(sel)})?.textContent || ""`);
const shown = sel => js(`const e = document.querySelector(${JSON.stringify(sel)}); return !!e && getComputedStyle(e).display !== "none" && !e.hidden && e.getClientRects().length > 0`);

await c.send('Runtime.enable');
try {
  await metrics(c, { width: 1280, height: 800, mobile: false });
  await js('localStorage.clear()').catch(() => {});
  const samson = data('samson');
  const light = () => js('if (document.documentElement.dataset.theme !== "light") document.getElementById("btn-theme").click()');

  // 1) 표시가 없으면 여정 파일을 요청하지 않고 기존 삼손 진입점이 그대로다.
  let mark = c.events.length;
  await go('/?map=simple#Judg.14');
  check(!c.events.slice(mark).some(e => e.method === 'Network.requestWillBeSent' && /journey/.test(e.params.request.url)), '표시가 없으면 여정 파일을 요청하지 않음');
  check(await shown('#story-entry') && !(await js('return document.getElementById("journey-entries")')), '표시가 없으면 기존 삼손 진입점 그대로');

  // 2) 진입점 → 장면 이동 → 읽던 곳으로
  await go('/?map=simple&lab=journey#Judg.14'); await ready(); await light();
  check(!(await shown('#story-entry')), '여정이 켜지면 기존 진입점은 숨김');
  check(await js('const b = document.querySelectorAll("#journey-entries button"); return b.length === 1 && b[0].textContent.includes("삼손 이야기") && b[0].textContent.includes("8장면 따라 읽기")'), '삼손 장에 진입점 하나');
  await clickSel(c, '#journey-entries button'); await arrived(samson, 2);
  check(await text('.journey-block .context-eyebrow') === '삼손 이야기 · 3 / 8', '읽던 장의 첫 장면에서 시작 (3 / 8)');
  check(await text('.journey-block .story-title') === samson.scenes[2].title, '장면 제목');
  check(await js(`const q = document.querySelector(".journey-quote").textContent.replace(/[“”…\u00a0]/g, "").trim();
    return document.querySelector(".journey-verse").textContent.includes(q)`), '인용문이 화면의 근거 절 본문 그대로');
  check(await js('return !document.querySelector(".journey-cite")'), '개역한글로 읽을 때는 역본 꼬리표 없음');
  check(await js('const r = document.getElementById("reading-return"); return !r.hidden && r.textContent.includes("사사기 14장")'), '읽던 곳으로 버튼');
  await until('document.activeElement?.classList.contains("story-ref")', '시작 뒤 초점');
  check(await js('return document.querySelectorAll("#journey-entries button").length === 0 && document.activeElement?.classList.contains("story-ref")'), '진행 중에는 진입점을 숨기고 초점은 조작부로');
  check(await js('return document.getElementById("story-block").getAttribute("aria-label") === "삼손 이야기" && __antilego.state.open'), '이야기 자리 이름과 지도 패널 열림');
  // 지도: 읽는 순서. 위치가 확정되지 않은 딤나·레히는 표시가 없고, 기본 지명 점은 숨긴다.
  await until('document.querySelectorAll("#map-wrap .journey-mark").length', '지도 표시');
  check(await js(`const marks = [...document.querySelectorAll("#map-wrap > .journey-layer .journey-mark")].map(m => m.dataset.place);
    return marks.join() === "a08174b,ab3fd96,ac87d4c,a339971,aa8edd2" && document.querySelectorAll(".journey-leg").length === 5`), '지도: 위치가 확정된 다섯 곳과 순서 선 다섯');
  check(await js(`const dots = [...document.querySelectorAll("#map circle[data-place]")];
    return dots.length > 0 && dots.every(d => getComputedStyle(d).display === "none") && !document.querySelector("#map .journey-leg, #map .journey-route")`), '지도: 여정 중에는 기본 지명 점을 숨기고 기본 지도 안에는 아무것도 넣지 않음');
  check(await text('.journey-note') === '위치가 확정되지 않아 지도에 표시하지 않습니다.' && await js('return !document.querySelector(".journey-mark.is-current")'), '위치 미확정 장면: 안내문, 지금 표시 없음');
  check((await text('.journey-block .story-limit')).includes('선은 읽는 순서입니다. 실제 경로가 아닙니다.') && await text('#map-wrap .journey-badge') === '선은 읽는 순서 · 실제 경로 아님', '선이 읽는 순서임을 화면에 적음');
  await still(); await until('document.getElementById("panel").getBoundingClientRect().right <= innerWidth + 1', '패널이 자리를 잡음');
  const over = await js('const m = [...document.querySelectorAll(".journey-mark")].find(m => getComputedStyle(m).display !== "none"), r = m.getBoundingClientRect(); return [__antilego.state.view.z, r.left + r.width / 2, r.top + r.height / 2, document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) === m]');
  await c.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: over[1], y: over[2], deltaX: 0, deltaY: -120 });
  check(over[3] && await until(`__antilego.state.view.z > ${over[0]} * 1.1`, '번호 위의 휠'), '번호 위에서 굴린 휠도 간단 지도를 확대함');
  await js('document.querySelector(".journey-next").focus()'); await key(c, 'Enter'); await arrived(samson, 3);
  await until('document.querySelector(\'.journey-mark[data-place="ac87d4c"]\')?.classList.contains("is-current")', '지금 표시');
  check(await js(`const m = document.querySelector('.journey-mark[data-place="ac87d4c"]'), b = document.getElementById("map").getBoundingClientRect(), r = m.getBoundingClientRect();
    return m.textContent === "4" && r.left >= b.left && r.right <= b.right && r.top >= b.top && r.bottom <= b.bottom
      && document.querySelectorAll(".journey-leg.is-passed").length === 2 && document.querySelectorAll(".journey-mark.is-passed").length === 2`), '지도: 지금 장면 표시가 지도 안에 있고 지나온 선·표시가 구분됨');
  await still();
  check(await markInside('ac87d4c') && await markInside('ab3fd96') && await markInside('a339971'), '지도 이동: 앞 장면·지금 장면·다음 장면의 표시가 지도 안에 온전히 보임');
  check(await js(`const b = document.getElementById("map").getBoundingClientRect();
    return [...document.querySelectorAll(".journey-mark")].filter(m => getComputedStyle(m).display !== "none").every(m => { const r = m.getBoundingClientRect();
      return r.left >= b.left + 3 && r.right <= b.right - 3 && r.top >= b.top + 3 && r.bottom <= b.bottom - 3; })`), '보이는 표시는 어느 것도 지도 가장자리에서 잘리지 않음');
  check(await js(`const r = [...document.querySelectorAll(".journey-mark")].filter(m => getComputedStyle(m).display !== "none").map(m => m.getBoundingClientRect());
    return r.length === 4 && r.every((a, i) => r.every((b, k) => i === k || a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top))`), '가까이 몰린 표시끼리 겹치지 않음');
  await shot(c, 'journey-samson-light.png');
  await js('document.getElementById("btn-theme").click()');
  check(await js('return document.documentElement.dataset.theme === "dark"') && await markInside('ac87d4c'), '어두운 화면에서도 같은 표시');
  await shot(c, 'journey-samson-dark.png'); await light();
  check(await js('return location.hash === "#Judg.14/ac87d4c" && document.activeElement?.classList.contains("journey-next")'), '키보드로 다음 장면, 초점 유지');
  check(await js(`const s = [...document.querySelectorAll(".journey-steps i")].map(i => i.className).join(",");
    return s === "is-passed,is-passed,is-passed,is-current,,,," && document.querySelectorAll(".journey-scene.is-passed").length === 3
      && document.querySelectorAll(".journey-scene.is-upcoming").length === 4
      && document.querySelector('.journey-scene[aria-current="step"] .journey-name').textContent === ${JSON.stringify(samson.scenes[3].title)}`), '지나온 장면과 남은 장면 구분');
  check(await text('.journey-list summary') === '장면 목록 · 지나온 3 · 남은 4', '장면 목록 요약');
  for (let n = 4; n < 8; n++) { await clickSel(c, '.journey-next'); await arrived(samson, n); }
  check(await js('return document.querySelector(".journey-next").disabled && document.activeElement?.classList.contains("story-ref")'), '마지막 장면: 다음 비활성, 초점은 본문 버튼으로');
  check(await text('.journey-note') === samson.scenes[7].note, '덧붙임 표시');
  await clickSel(c, '.journey-prev'); await arrived(samson, 6);
  await js('document.querySelector(".journey-list").open = true'); await clickSel(c, '.journey-scene'); await arrived(samson, 0);
  check(await js('return __antilego.state.book === "Judg" && __antilego.state.ch === 13'), '장면 목록에서 첫 장면으로');
  await js('__labJourney.step(1)'); await arrived(samson, 1);
  check(await text('.journey-note') === '넓은 곳의 이름입니다. 지도의 표시는 대표 위치입니다.'
    && await js('return document.querySelector(\'.journey-mark[data-place="ab3fd96"]\').classList.contains("is-area")'), '넓은 곳: 대표 위치 안내와 표시');
  await js('document.querySelector(\'.journey-mark[data-place="aa8edd2"]\').click()'); await arrived(samson, 6);
  check(await js('return document.querySelector(\'.journey-mark[data-place="a08174b"]\').textContent === "1·8"'), '지도 표시를 눌러 그 장면으로, 같은 곳의 번호는 한 표시에');
  await clickSel(c, '#reading-return');
  await until('!__labJourney.J.active && __antilego.state.data?.chapter === 14 && document.getElementById("reading-return").hidden', '읽던 곳으로 복귀');
  check(await js('return document.getElementById("story-block").hidden && !document.querySelector(".journey-verse") && document.querySelectorAll("#journey-entries button").length === 1'), '복귀 뒤 여정 정리, 진입점 복원');
  check(await js(`const dots = [...document.querySelectorAll("#map circle[data-place]")];
    return !document.querySelector(".journey-layer, .journey-badge") && dots.length > 0 && dots.every(d => getComputedStyle(d).display !== "none")`), '복귀 뒤 지도 표시를 걷고 기본 지명 점 복원');
  check(!(await shown('#story-entry')) && await js('return !document.documentElement.classList.contains("journey-on")'), '복귀 뒤에도 기존 진입점은 숨김');

  // 3) 다른 장으로 직접 옮기면 여정이 끝난다. 끝내기는 그 자리에 머문다.
  await clickSel(c, '#journey-entries button'); await arrived(samson, 2);
  await js('location.hash = "#Judg.17"');
  await until('!__labJourney.J.active && __antilego.state.data?.chapter === 17', '다른 장으로 이동');
  check(await js('return document.getElementById("story-block").hidden && document.querySelectorAll("#journey-entries button").length === 0'), '여정 밖의 장에는 진입점 없음');
  const ruth = data('ruth');
  await js('location.hash = "#Ruth.3"'); await until('__antilego.state.data?.book === "Ruth" && document.querySelector("#journey-entries button")', '룻기 3장');
  await clickSel(c, '#journey-entries button'); await arrived(ruth, 5);
  check(await text('.journey-block .context-eyebrow') === '룻 이야기 · 6 / 6', '장면이 없는 장에서는 바로 다음 장면으로');
  await clickSel(c, '.journey-end');
  check(await js('return !__labJourney.J.active && __antilego.state.ch === 4 && document.activeElement?.dataset.journey === "ruth" && !document.getElementById("reading-return").hidden'), '끝내기: 자리 유지, 초점은 진입점, 읽던 곳으로 남음');

  // 4) 모든 여정을 처음부터 끝까지. 역본 셋에서 이동 결과가 같아야 한다.
  const walks = {};
  for (const ver of ['krv', 'kjv', 'bsb']) {
    await js(`__antilego.setVersion("${ver}")`);
    await until(`__antilego.curVer().id === "${ver}" && __antilego.state.data`, ver + ' 전환');
    const seen = [];
    for (const entry of index.journeys) {
      const j = data(entry.id);
      await js(`__labJourney.start("${j.id}", 0)`);
      for (let n = 0; n < j.scenes.length; n++) {
        if (n) await js('__labJourney.step(1)');
        if (!(await arrived(j, n))) break;
        seen.push(await js('return [__labJourney.J.active.j.id, __labJourney.J.active.i, location.hash, document.querySelector(".journey-verse").dataset.v].join(" ")'));
      }
      await js('__labJourney.finish(false)');
    }
    walks[ver] = seen;
    check(seen.length === index.journeys.reduce((a, e) => a + e.scenes, 0), `${ver}: 여정 ${index.journeys.length}개의 모든 장면 도착 (${seen.length})`);
    if (ver === 'kjv') {
      await js('__labJourney.start("samson", 0)'); await arrived(samson, 0);
      check(await text('.journey-cite') === '개역한글', '다른 역본에서는 인용문에 개역한글 꼬리표');
      await js('__labJourney.finish(false)');
    }
  }
  check(JSON.stringify(walks.krv) === JSON.stringify(walks.kjv) && JSON.stringify(walks.krv) === JSON.stringify(walks.bsb), '개역한글·KJV·BSB 이동 결과가 같음');
  await js('__antilego.setVersion("krv")'); await until('__antilego.curVer().id === "krv" && __antilego.state.data', 'krv 복귀');

  // 4-2) 간단 지도의 이동: 장면마다 지금 표시가 지도 안에 온다. 지명 선택을 하지 않는 장면(살라미)과 장이 바뀌는 장면도 같다.
  const paul = data('paul-1');
  await js('__labJourney.start("paul-1", 0)'); await arrived(paul, 0); await still();
  let outside = [], moved = 0;
  for (let n = 1; n < paul.scenes.length; n++) {
    const moving = await stepAndWatch(1); await arrived(paul, n);
    if (moving) moved++;
    await still();
    if (!(await markInside(paul.scenes[n].place))) outside.push(n + 1);
  }
  check(outside.length === 0, `간단 지도: 1차 여행의 모든 장면에서 지금 표시가 지도 안 (밖: ${outside.join(',') || '없음'})`);
  check(moved >= 10, `간단 지도: 장면 사이를 움직여서 옮김 (${moved}/13)`);
  await js('__labJourney.open(2)'); await arrived(paul, 2); await still();
  const before = await js('return JSON.stringify(__antilego.state.view)');
  await js('__labJourney.step(1)'); await arrived(paul, 3);
  await until(`__labJourney.J.cam.moving && JSON.stringify(__antilego.state.view) !== ${JSON.stringify(before)}`, '이동 중');
  const held = await js('document.getElementById("map-wrap").dispatchEvent(new PointerEvent("pointerdown", { bubbles: true })); return JSON.stringify(__antilego.state.view)');
  await sleep(250);
  check(await js('return !__labJourney.J.cam.moving') && held === await js('return JSON.stringify(__antilego.state.view)'), '지도를 직접 누르면 이동을 멈춤');
  await c.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  const calm = [await stepAndWatch(1), await stepAndWatch(1)]; await arrived(paul, 5);
  check(calm.every(m => m === false) && await markInside(paul.scenes[5].place), '움직임 줄이기: 이동 없이 바로 옮김');
  await c.send('Emulation.setEmulatedMedia', { features: [] });
  await js('__labJourney.finish(false)');

  // 5) 모바일 폭: 가로 넘침 없음, 조작부가 시트 안에 보임
  await metrics(c, { width: 390, height: 844, mobile: true });
  await go('/?map=simple&lab=journey#Acts.27'); await ready();
  const rome = data('rome');
  await clickSel(c, '#journey-entries button'); await arrived(rome, 0);
  await sleep(200);
  check(await js('return document.documentElement.scrollWidth <= innerWidth && document.querySelector(".journey-block").getBoundingClientRect().right <= innerWidth'), '모바일: 가로 넘침 없음');
  check(await js(`const p = document.getElementById("panel").getBoundingClientRect(), k = document.querySelector(".story-controls").getBoundingClientRect(),
    m = document.getElementById("map").getBoundingClientRect(); return k.top >= p.top && k.bottom <= innerHeight && m.height >= 120 && m.top < innerHeight`), '모바일: 조작부와 지도가 시트 안에 보임');
  check(await js('const v = document.querySelector(".journey-verse").getBoundingClientRect(); return v.top >= 40 && v.bottom <= document.getElementById("panel").getBoundingClientRect().top + 4'), '모바일: 근거 절이 시트 위 본문에 보임');
  await shot(c, 'journey-rome-mobile.png');
  await js('__labJourney.finish(false)');
  await c.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  const crowded = [];
  for (const entry of index.journeys) {
    const j = data(entry.id);
    await js(`__labJourney.start("${j.id}", 0)`);
    for (let n = 0; n < j.scenes.length; n++) {
      if (n) await js('__labJourney.step(1)');
      await arrived(j, n);
      if (await js(`await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
        const rect = s => [...document.querySelectorAll(s)].filter(m => getComputedStyle(m).display !== 'none').map(m => m.getBoundingClientRect()), all = [...rect('.journey-mark'), ...rect('.journey-label')];
        return all.some((a, i) => all.slice(i + 1).some(b => a.left < b.right - .5 && b.left < a.right - .5 && a.top < b.bottom - .5 && b.top < a.bottom - .5))`)) crowded.push(`${j.id} ${n + 1}`);
    }
    await js('__labJourney.finish(false)');
  }
  check(crowded.length === 0, `모바일: 모든 장면에서 번호·이름표끼리 겹치지 않음 (겹침: ${crowded.join(', ') || '없음'})`);
  await c.send('Emulation.setEmulatedMedia', { features: [] });
  await metrics(c, { width: 1280, height: 800, mobile: false });

  // 6) 목록을 못 받으면 기존 삼손 데모가 그대로 남는다.
  await mockFetch(c, '*lab/journey/index.json*', () => ({ status: 404, body: '{}' }));
  await go('/?map=simple&lab=journey#Judg.13'); await sleep(400);
  check(await shown('#story-entry') && await js('return !window.__labJourney?.J.ready && document.querySelectorAll("#journey-entries button").length === 0'), '목록 실패: 기존 진입점 유지');
  await clearMocks(c);

  const errors = c.events.filter(e => e.method === 'Runtime.exceptionThrown' || e.method === 'Runtime.consoleAPICalled' && e.params.type === 'error');
  check(errors.length === 0, `JS 예외·console.error ${errors.length}건`);
  if (errors.length) console.log(JSON.stringify(errors).slice(0, 2000));
  await js('localStorage.clear()').catch(() => {});
  console.log(`Journey browser: ${count - failures.length}/${count} PASS`);
  if (failures.length) process.exitCode = 1;
} finally { c.close(); }
