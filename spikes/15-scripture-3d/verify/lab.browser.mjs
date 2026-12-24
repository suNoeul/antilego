// Spike 15 — 본문 치수(?lab=model3d) 브라우저 검사. 외부망 없이 돈다.
//   스크린샷을 남기려면 M3D_SHOTS_DIR=spikes/15-scripture-3d/shots 를 주고 run.mjs를 돌린다.
import { connect, evalJs, metrics, key, sleep } from '../../09-a11y-esv/verify/cdp.mjs';
import { shot as baseShot } from '../../08-versions/verify/cdp.mjs';
import { join } from 'node:path';
const ORIGIN = process.env.WEB_ORIGIN || 'http://127.0.0.1:8773';
const SHOTS = process.env.M3D_SHOTS_DIR;
const c = await connect(), failures = []; let count = 0;
const js = code => evalJs(c, code);
const check = (value, label) => { count++; console.log(`${value ? 'PASS' : 'FAIL'} | ${label}`); if (!value) failures.push(label); };
const until = async (expr, label = expr) => {
  for (let i = 0; i < 100; i++) { if (await js(`return !!(${expr})`)) return true; await sleep(70); }
  check(false, '기다리다 시간 초과: ' + label); return false;
};
const shot = async name => { if (SHOTS) await baseShot(c, join(SHOTS, name)); };
const press = async pt => {
  await c.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: pt.x, y: pt.y, button: 'left', clickCount: 1 });
  await c.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: pt.x, y: pt.y, button: 'left', clickCount: 1 });
  await sleep(120);
};
// 요소를 화면에 들여놓고 그 한가운데를 실제 마우스로 누른다.
const click = async (sel, nth = 0, block = 'center') => {
  const pt = await js(`const el = document.querySelectorAll(${JSON.stringify(sel)})[${nth}]; if (!el) return null;
    el.scrollIntoView({ block: ${JSON.stringify(block)} }); const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };`);
  if (!pt) { check(false, '누를 요소 없음: ' + sel); return null; }
  await press(pt);
  return pt;
};
const requested = (from, re) => c.events.slice(from).some(e => e.method === 'Network.requestWillBeSent' && re.test(e.params.request.url));
const chapter = async (n, v) => {
  await js(`location.hash = "#Exod.${n}"`);
  return until(`__antilego.state.data?.chapter === ${n}` + (v ? ` && document.querySelector('.verse[data-v="${v}"] .m3d-mark')` : ''), `출 ${n}장`);
};
const name = text => until(`document.body.classList.contains("m3d-open") && document.querySelector(".m3d-name")?.textContent === ${JSON.stringify(text)}`, '패널에 ' + text);
const marks = v => js(`return [...document.querySelectorAll('.verse[data-v="${v}"] .m3d-mark')].map(b => b.textContent).join('|')`);

await c.send('Runtime.enable');
try {
  await metrics(c, { width: 1280, height: 800, mobile: false });

  // 1) 표시가 없으면 실험 기능의 코드도 데이터도 요청하지 않는다.
  let from = c.events.length;
  await c.send('Page.navigate', { url: ORIGIN + '/?map=simple#Exod.25' });
  await until('window.__antilego?.state.data?.chapter === 25');
  check(!requested(from, /\/lab(\.js|\/)|data\/lab\//), '표시가 없으면 실험 기능의 코드도 데이터도 요청하지 않음');
  check(await js('return !document.querySelector(".m3d-entry, .m3d-mark, .m3d-vmark, .m3d-panel")'), '표시가 없으면 화면에 흔적 없음');
  const plain = await js('return [...document.querySelectorAll("#verses .verse")].map(p => p.textContent).join("\\n")');

  // 2) 표시가 있으면 진입 버튼과 본문 표시가 붙는다. 패널의 코드는 아직 받지 않는다.
  from = c.events.length;
  await c.send('Page.navigate', { url: ORIGIN + '/?map=simple&lab=model3d#Exod.25' });
  await until('window.__antilego?.state.data?.chapter === 25 && document.querySelector(\'.verse[data-v="10"] .m3d-mark\')', '출 25장의 표시');
  check(await js('return document.documentElement.dataset.lab === "model3d"'), '실험 기능 시작');
  check(await js('const b = document.querySelector(".m3d-entry"); return !!b && b.textContent.includes("성막") && b.getAttribute("aria-expanded") === "false"'), '장 진입 버튼');
  check(requested(from, /data\/lab\/model3d\/index\.json/) && requested(from, /data\/lab\/model3d\/tabernacle\.json/), '모형 목록과 이 장의 데이터를 받음');
  check(!requested(from, /lab\/model3d\/(view|core|gl)\.js/), '패널의 코드는 열기 전에는 받지 않음');
  check(await marks(10) === '이 규빗 반|일 규빗 반|일 규빗 반', '출 25:10의 치수 표현 셋을 누를 수 있음');
  check(await js('const cs = getComputedStyle(document.querySelector(".m3d-mark")); return cs.textDecorationLine === "none" && cs.color === getComputedStyle(document.querySelector(".verse")).color'), '본문 안의 표시에는 밑줄이 없고 글자색도 본문 그대로');
  check(await js('return [...document.querySelectorAll("#verses .verse")].map(p => p.textContent).join("\\n")') === plain, '표시를 붙여도 화면의 본문 글자는 그대로');
  check(await js(`const d = await (await fetch('/data/krv/books/Exod/25.json')).json(), m = await import('/lab/annotate.js');
    return d.verses.every(v => m.verseText(document.querySelector('.verse[data-v="' + v.v + '"]')).text === v.text);`), '절마다 개역한글 본문과 한 글자도 다르지 않음');

  // 3) 출 25:10: 치수 표현을 누르면 궤의 치수와 근거 절이 열린다.
  from = c.events.length;
  await click('.verse[data-v="10"] .m3d-mark', 0);
  await name('증거궤');
  check(requested(from, /lab\/model3d\/view\.js/) && requested(from, /lab\/model3d\/core\.js/), '패널의 코드는 열 때 받음');
  const ark = await js(`return {
    rows: [...document.querySelectorAll('.m3d-card .m3d-dim')].map(r => [r.querySelector('.m3d-key').textContent, r.querySelector('.m3d-val').textContent, r.querySelector('.m3d-range').textContent, r.classList.contains('is-on')].join(' ')).join('/'),
    quote: document.querySelector('.m3d-card .m3d-quote q')?.textContent,
    refs: [...document.querySelectorAll('.m3d-card .m3d-dim:first-child .m3d-ref')].map(b => b.dataset.ref).join(),
    refText: document.querySelector('.m3d-card .m3d-ref')?.textContent,
    pressed: [...document.querySelectorAll('.verse[data-v="10"] .m3d-mark')].map(b => b.getAttribute('aria-pressed') + (b.classList.contains('is-dim') ? '*' : '')).join(),
    assumed: document.querySelector('.m3d-card .m3d-assumed')?.textContent || '',
    expanded: document.querySelector('.m3d-entry').getAttribute('aria-expanded'), hidden: document.getElementById('m3d-panel').getAttribute('aria-hidden') };`);
  check(ark.rows === '장 2.5규빗 약 1.1–1.3m true/광 1.5규빗 약 68–78cm false/고 1.5규빗 약 68–78cm false', `궤의 치수: 규빗과 미터 범위, 누른 치수 강조 (${ark.rows})`);
  check(ark.quote === '장이 이 규빗 반' && ark.refs === 'Exod.25.10,Exod.37.1' && ark.refText === '지시 출 25:10', `근거 구절과 지시·제작의 근거 절 (${ark.quote} / ${ark.refs} / ${ark.refText})`);
  check(ark.pressed === 'true*,true,true', `본문의 눌린 표시 (${ark.pressed})`);
  check(ark.assumed.includes('가정'), '가정한 배치는 가정이라고 표시');
  check(ark.expanded === 'true' && ark.hidden === 'false', '진입 버튼과 패널의 상태');
  await js('document.documentElement.dataset.theme = "light"');
  await sleep(120);
  await shot('desktop-light-ark.png');

  // 3-가) 3D: 실제로 그려지고, 캔버스를 눌러 항목을 고르고, 환산과 시점을 바꾼다.
  check(requested(from, /lab\/model3d\/gl\.js/), '3D를 그리는 코드도 열 때 받음');
  await until('__m3d.state.gl && __m3d.state.idle', '3D 준비');
  const px = await js('return __m3d.pixels()');
  check(!!px && px.drawn > 400, `무채색 모형이 그려짐 (${JSON.stringify(px)})`);
  check(await js('return !!document.querySelector(".m3d-labels .m3d-l-dim")?.textContent.includes("2.5규빗")'), '고른 항목의 치수가 모형 위에 적힘');
  await js('document.querySelector(".m3d-items .m3d-chip[aria-pressed=\\"true\\"]").click()');
  await until('__m3d.state.sel === null && __m3d.state.idle', '전체 보기');
  await shot('desktop-light-overview.png');
  const at = await js('return __m3d.screenOf("altar")');
  if (at) await press(at); else check(false, '번제단의 화면 좌표');
  await name('번제단');
  await until('__m3d.state.idle', '시점 이동 끝');
  await js('document.querySelector(".m3d-scale [data-cm=\\"52\\"]").click()');
  check(await js('return __m3d.state.cm === 52 && document.querySelector(".m3d-scale-note").textContent.includes("3.3규빗")'), '규빗 환산을 약 52cm로 바꿈');
  await js('document.querySelector(".m3d-ctl [data-act=\\"top\\"]").click()');
  await until('__m3d.state.top && __m3d.state.idle && Math.abs(__m3d.state.cam.el - Math.PI / 2) < 1e-6', '위에서 보기');
  const az0 = await js('document.querySelector(".m3d-canvas").focus(); return __m3d.state.cam.az');
  await key(c, 'ArrowLeft');
  check(await js(`return __m3d.state.cam.az !== ${az0} && !__m3d.state.top`), '키보드로 모형을 돌림');
  await js('document.querySelector(".m3d-ctl [data-act=\\"reset\\"]").click()');
  await until('__m3d.state.idle', '처음 시점으로');
  await click('.verse[data-v="10"] .m3d-mark', 0);
  await name('증거궤');

  // 4) 근거 절로 가기: 제작 본문(출 37:1)으로 갔다가 지시 본문(출 25:10)으로 돌아온다.
  await click('.m3d-card .m3d-ref[data-ref="Exod.37.1"]');
  await until('__antilego.state.data?.chapter === 37 && document.querySelector(\'.verse[data-v="1"].verse-hl\')', '출 37:1로 이동해 그 절을 표시');
  check(await js('return location.hash === "#Exod.37" && document.body.classList.contains("m3d-open") && document.querySelector(".m3d-name").textContent === "증거궤"'), '다른 장으로 가도 패널이 열려 있음');
  await until('document.querySelector(\'.verse[data-v="1"] .m3d-mark[aria-pressed="true"]\')', '출 37:1의 표시가 눌린 상태');
  await click('.m3d-card .m3d-ref[data-ref="Exod.25.10"]');
  await until('__antilego.state.data?.chapter === 25 && document.querySelector(\'.verse[data-v="10"].verse-hl\')', '출 25:10으로 돌아와 그 절을 표시');

  // 5) 출 26:15–16: 키보드로 열고, 항목을 고르고, Esc로 닫는다.
  await chapter(26, 16);
  check(await marks(16) === '십 규빗|일 규빗 반', '출 26:16의 치수 표현');
  check([await marks(18), await marks(20), await marks(22)].join('/') === '널판 스물/널판 스물/널판 여섯', '널판의 개수 표현');
  await js('document.querySelector(\'.verse[data-v="16"] .m3d-mark\').focus()');
  await key(c, 'Enter');
  await name('널판');
  check(await js('return document.activeElement?.id === "m3d-title"'), '키보드로 열면 초점이 패널로 감');
  check(await js('return [...document.querySelectorAll(".m3d-card .m3d-chip")].map(b => b.textContent).join("|")') === '남편 널판 스물|북편 널판 스물|서편 널판 여섯|모퉁이 널판 둘', '널판의 부분');
  await js('[...document.querySelectorAll(".m3d-items .m3d-chip")].find(b => b.textContent === "번제단").focus()');
  await key(c, 'Enter');
  check(await js('return document.querySelector(".m3d-name").textContent === "번제단" && document.querySelector(".m3d-items .m3d-chip[aria-pressed=\\"true\\"]")?.textContent === "번제단"'), '키보드로 항목을 고름');
  await key(c, 'Escape');
  check(await js('return !document.body.classList.contains("m3d-open") && document.getElementById("m3d-panel").getAttribute("aria-hidden") === "true"'), 'Esc로 닫힘');
  check(await js('return document.activeElement?.classList.contains("m3d-mark") && document.activeElement.closest(".verse").dataset.v === "16"'), '닫으면 초점이 누른 자리로 돌아옴');

  // 6) 출 27:1, 27:9–18
  await chapter(27, 18);
  check(await marks(1) === '오 규빗|오 규빗|삼 규빗', '출 27:1의 치수 표현');
  const c27 = []; for (const v of [9, 11, 12, 13, 14, 15, 16, 18]) c27.push(await marks(v));
  check(c27.join('/') === '백 규빗/백 규빗/오십 규빗/오십 규빗/십 오 규빗/십 오 규빗/이십 규빗/백 규빗|오십 규빗|오 규빗', `출 27:9–18의 치수 표현 (${c27.join('/')})`);
  await click('.verse[data-v="1"] .m3d-mark', 2);
  await name('번제단');
  check(await js('return [...document.querySelectorAll(".m3d-card .m3d-dim")].map(r => r.querySelector(".m3d-key").textContent + r.querySelector(".m3d-val").textContent + (r.classList.contains("is-on") ? "*" : "")).join()') === '장5규빗,광5규빗,고3규빗*', '번제단의 치수와 누른 치수');
  await click('.verse[data-v="18"] .m3d-mark', 0);
  await name('뜰');
  check(await js('return document.querySelector(".m3d-card .m3d-dim .m3d-range").textContent') === '약 45–52m', '뜰의 장 100규빗의 미터 범위');
  await click('.verse[data-v="16"] .m3d-mark', 0);
  await name('뜰 문의 장');
  await click('.m3d-card .m3d-up');
  await name('뜰 동편');
  await js('window.scrollTo(0, 0)');
  await click('.m3d-card .m3d-ref[data-ref="Exod.27.13"]');
  await until('document.querySelector(\'.verse[data-v="13"].verse-hl\')', '같은 장의 근거 절로 가서 그 절을 표시');

  // 7) 치수 표
  const table = await js(`const t = document.querySelector('.m3d-table'), rows = [...t.querySelectorAll('tbody tr')]; return {
    head: [...t.querySelectorAll('thead th')].map(th => th.textContent).join('|'), names: t.querySelectorAll('.m3d-rowname').length,
    lamp: rows.find(tr => tr.querySelector('.m3d-rowname')?.textContent === '등대')?.textContent || '',
    ark: rows.find(tr => tr.querySelector('.m3d-rowname')?.textContent === '증거궤')?.textContent || '' };`);
  check(table.head === '이름|치수|수치|미터|근거 절' && table.names === 23, '치수 표: 이름, 치수, 수치, 미터, 근거 절');
  check(table.lamp.includes('본문에 치수 없음'), '치수가 없는 것은 "본문에 치수 없음"으로 적음');
  check(table.ark.includes('2.5규빗') && table.ark.includes('약 1.1–1.3m') && table.ark.includes('출 25:10'), `표의 한 줄에 규빗, 미터 범위, 근거 절 (${table.ark})`);
  await click('.m3d-rowname', 3);
  check(await js('return document.querySelector(".m3d-name").textContent === "등대" && document.querySelector(".m3d-nodims")?.textContent.includes("본문에 치수 없음")'), '표에서 항목을 고름');

  // 8) 지도 패널과 함께 열리지 않는다.
  await js('document.getElementById("btn-map").click()');
  await until('document.body.classList.contains("panel-open")', '지도 패널 열림');
  check(await js('return !document.body.classList.contains("m3d-open")'), '지도 패널이 열리면 자리를 내줌');
  await js('document.querySelector(".m3d-entry").click()');
  await name('성막 전체');
  check(await js('return !document.body.classList.contains("panel-open")'), '치수를 열면 지도 패널이 닫힘');
  await js('document.querySelector(".m3d-close").click()');
  check(await js('return !document.body.classList.contains("m3d-open") && document.body.classList.contains("panel-open")'), '닫으면 지도 패널이 돌아옴');
  await js('document.getElementById("btn-map").click()');

  // 9) 다른 실험 기능의 표시와 겹치면 절 끝의 표지로 남는다.
  await chapter(30, 2);
  const over = await js(`const m = await import('/lab/annotate.js');
    const p = document.querySelector('.verse[data-v="2"]'), before = m.verseText(p).text;
    m.unannotate(p, 'model3d');
    m.annotate(p, m.findAll(before, '규빗'), () => document.createElement('span'), 'other');
    __m3dLab.remark();
    await new Promise(r => setTimeout(r, 250));
    return { same: m.verseText(p).text === before, vmarks: p.querySelectorAll('.m3d-vmark').length, marks: p.querySelectorAll('.m3d-mark').length,
      label: p.querySelector('.m3d-vmark')?.getAttribute('aria-label'), others: p.querySelectorAll('[data-lab-mark="other"]').length };`);
  check(over.vmarks === 1 && over.marks === 0 && over.others >= 3 && over.label === '분향할 단의 치수 보기', `겹치면 절 끝에 표지 하나 (${JSON.stringify(over)})`);
  check(over.same, '표지를 붙여도 본문 글자는 그대로');
  await click('.verse[data-v="2"] .m3d-vmark');
  await name('분향할 단');

  // 10) 치수 데이터가 없는 장으로 가면 닫히고 진입점도 없다.
  await chapter(28);
  await sleep(200);
  check(await js('return !document.body.classList.contains("m3d-open") && !document.querySelector(".m3d-entry, .m3d-mark, .m3d-vmark")'), '치수 데이터가 없는 장에서는 닫히고 진입점도 없음');

  // 11) 다크 모드
  await chapter(25, 10);
  await click('.verse[data-v="10"] .m3d-mark', 0);
  await name('증거궤');
  // 검사용 Chrome은 시스템 설정에 따라 다크로 시작할 수 있으므로, 테마 표시(html[data-theme])를 직접 정해 놓고 잰다.
  await js('document.documentElement.dataset.theme = "light"');
  await sleep(120);
  const light = await js('return getComputedStyle(document.getElementById("m3d-panel")).backgroundColor');
  await js('document.documentElement.dataset.theme = "dark"');
  await sleep(120);
  const dark = await js('return { theme: document.documentElement.dataset.theme, bg: getComputedStyle(document.getElementById("m3d-panel")).backgroundColor, ink: getComputedStyle(document.querySelector(".m3d-name")).color }');
  check(light === 'rgb(255, 253, 248)' && dark.theme === 'dark' && dark.bg === 'rgb(32, 29, 26)' && dark.ink === 'rgb(232, 226, 216)', `라이트와 다크에서 패널이 테마 색을 따름 (${light} / ${JSON.stringify(dark)})`);
  await shot('desktop-dark-ark.png');
  await js('document.documentElement.dataset.theme = "light"');
  await sleep(120);
  await js('__m3dLab.closePanel()');

  // 12) 모바일 폭(390px): 시트, 가로 넘침 없음, 누른 절과 근거 절이 시트 위에 보임
  await metrics(c, { width: 390, height: 844, mobile: true });
  await sleep(250);
  const tap = await js(`const el = document.querySelector('.verse[data-v="10"] .m3d-mark'); el.scrollIntoView({ block: 'center' });
    window.scrollBy(0, el.getBoundingClientRect().top - innerHeight * 0.68);
    const r = el.getBoundingClientRect(), hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return { x: r.left + r.width / 2, y: r.top + r.height / 2, onMark: hit === el };`);
  check(tap.onMark, '모바일에서 누를 자리에 다른 것이 덮여 있지 않음');
  await press(tap);
  await name('증거궤');
  await sleep(400);
  const mob = await js(`const panel = document.getElementById('m3d-panel'), p = panel.getBoundingClientRect(), m = document.querySelector('.verse[data-v="10"] .m3d-mark').getBoundingClientRect();
    return { overflow: document.documentElement.scrollWidth - innerWidth, inner: panel.scrollWidth - panel.clientWidth, panelTop: p.top, panelW: p.width, markTop: m.top, markBottom: m.bottom, vh: innerHeight, vw: innerWidth };`);
  check(mob.overflow <= 0 && mob.inner <= 0, `모바일 폭에서 가로로 넘치지 않음 (${JSON.stringify(mob)})`);
  check(mob.panelTop > mob.vh * 0.35 && Math.abs(mob.panelW - mob.vw) < 2, '모바일에서는 아래에서 올라오는 시트');
  check(!!tap && tap.y > mob.panelTop && mob.markBottom <= mob.panelTop && mob.markTop >= 48, `시트에 가려질 자리를 눌러도 그 절이 시트 위에 보임 (누른 곳 ${tap?.y}, 시트 ${mob.panelTop}, 표시 ${mob.markTop}–${mob.markBottom})`);
  await shot('mobile-light-ark.png');
  await click('.m3d-card .m3d-ref[data-ref="Exod.25.10"]');
  await until('document.querySelector(\'.verse[data-v="10"].verse-hl\')', '모바일에서 근거 절로');
  await sleep(250);
  const back = await js('const v = document.querySelector(\'.verse[data-v="10"]\').getBoundingClientRect(), p = document.getElementById("m3d-panel").getBoundingClientRect(); return { top: v.top, panelTop: p.top }');
  check(back.top >= 48 && back.top < back.panelTop, `근거 절로 가면 그 절이 시트 위에 보임 (${JSON.stringify(back)})`);

  // 13) 주소로 바로 열기
  await metrics(c, { width: 1280, height: 800, mobile: false });
  await c.send('Page.navigate', { url: ORIGIN + '/?map=simple&lab=model3d&m3d=tabernacle.altar#Exod.27' });
  await name('번제단');

  // 14) WebGL이 없는 기기: 3D 대신 안내가 나오고 카드와 치수 표는 그대로다.
  const off = await c.send('Page.addScriptToEvaluateOnNewDocument', { source: 'const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...a) { return /webgl/.test(t) ? null : g.call(this, t, ...a); };' });
  await c.send('Page.navigate', { url: ORIGIN + '/?map=simple&lab=model3d&m3d=tabernacle.ark#Exod.25' });
  await name('증거궤');
  check(await js('return __m3d.state.gl === false && !!document.querySelector(".m3d-nogl") && !document.querySelector(".m3d-canvas") && document.querySelectorAll(".m3d-table tbody tr").length > 20 && document.querySelectorAll(".m3d-card .m3d-dim").length === 3'), 'WebGL이 없으면 안내와 치수 표');
  try { await c.send('Page.removeScriptToEvaluateOnNewDocument', { identifier: off?.identifier ?? off?.result?.identifier }); } catch { /* 세션이 끝나면 함께 사라진다 */ }

  const errors = c.events.filter(e => e.method === 'Runtime.exceptionThrown' || e.method === 'Runtime.consoleAPICalled' && e.params.type === 'error');
  check(errors.length === 0, `JS 예외·console.error ${errors.length}건`);
  if (errors.length) console.log(JSON.stringify(errors).slice(0, 2000));
  console.log(`Scripture 3D browser: ${count - failures.length}/${count} PASS`);
  if (failures.length) process.exitCode = 1;
} finally {
  try { await c.send('Emulation.clearDeviceMetricsOverride'); } catch { /* 이미 닫힘 */ }
  c.close();
}
