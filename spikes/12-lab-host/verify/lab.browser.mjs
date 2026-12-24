// 실험 기능 로더 검사. 표시가 없으면 아무것도 불러오지 않고, 표시가 있으면 해당 모듈만 시작한다.
// 다른 실험 기능의 브라우저 검사를 쓸 때 본보기로 삼는다(외부망 없이 통과해야 한다).
import { connect, evalJs, sleep } from '../../09-a11y-esv/verify/cdp.mjs';
const ORIGIN = process.env.WEB_ORIGIN || 'http://127.0.0.1:8765';
const c = await connect(), failures = []; let count = 0;
const js = code => evalJs(c, code);
const check = (value, label) => { count++; console.log(`${value ? 'PASS' : 'FAIL'} | ${label}`); if (!value) failures.push(label); };
const until = async expr => {
  for (let i = 0; i < 100; i++) { if (await js(`return !!(${expr})`)) return; await sleep(70); }
  throw new Error('Timeout: ' + expr);
};
await c.send('Runtime.enable');
try {
  // 1) 표시가 없으면 로더도 실험 모듈도 요청하지 않는다.
  const mark = c.events.length;
  await c.send('Page.navigate', { url: ORIGIN + '/?map=simple#Judg.13' });
  await until('window.__antilego?.state.data?.chapter === 13');
  check(!c.events.slice(mark).some(e => e.method === 'Network.requestWillBeSent' && /\/lab(\.js|\/)/.test(e.params.request.url)),
    '표시가 없으면 lab 파일을 요청하지 않음');
  check(await js('return !document.documentElement.dataset.lab && !window.__antilegoLabs'), '표시가 없으면 실험 기능 흔적 없음');

  // 2) ?lab=sample: 모듈이 시작되고 본문·선택 알림을 받는다.
  await c.send('Page.navigate', { url: ORIGIN + '/?map=simple&lab=sample#Judg.13' });
  await until('window.__antilego?.state.data?.chapter === 13 && window.__labSample');
  check(await js('return document.documentElement.dataset.lab === "sample"'), 'sample 실험 기능 시작');
  check(await js('return __labSample.hasState && __labSample.canGo'), 'app 핸들 전달');
  check(await js('return __labSample.seen.chapter === 1 && __labSample.seen.last === "Judg.13"'), '첫 장의 chapter 알림');
  check(await js('return __labSample.seen.apply >= 1'), 'apply 알림');
  await js('location.hash = "#Judg.14"'); await until('__antilego.state.data?.chapter === 14');
  check(await js('return __labSample.seen.chapter === 2 && __labSample.seen.last === "Judg.14"'), '장 이동 뒤 chapter 알림');

  // 3) 없는 이름·잘못된 이름은 조용히 건너뛰고 읽기는 그대로 동작한다.
  await c.send('Page.navigate', { url: ORIGIN + '/?map=simple&lab=sample,no-such-lab,../x#Judg.13' });
  await until('window.__antilego?.state.data?.chapter === 13 && window.__antilegoLabs');
  check(await js('return __antilegoLabs.started.join() === "sample" && __antilegoLabs.requested.join() === "sample,no-such-lab"'),
    '없는 이름은 건너뛰고 잘못된 이름은 요청하지 않음');
  check(await js('return document.querySelectorAll("#verses .verse").length > 0'), '실험 기능 실패에도 본문 유지');
  const errors = c.events.filter(e => e.method === 'Runtime.exceptionThrown' || e.method === 'Runtime.consoleAPICalled' && e.params.type === 'error');
  check(errors.length === 0, `JS 예외·console.error ${errors.length}건`);
  if (errors.length) console.log(JSON.stringify(errors).slice(0, 2000));
  console.log(`Lab host browser: ${count - failures.length}/${count} PASS`);
  if (failures.length) process.exitCode = 1;
} finally { c.close(); }
