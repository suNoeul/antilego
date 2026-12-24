// 단위 각주(?lab=units) 화면 검사. 외부망 없이 전용 Chrome에서 돈다.
import { existsSync, readFileSync } from 'node:fs';
import { connect, evalJs, sleep, metrics, key } from '../../09-a11y-esv/verify/cdp.mjs';
const ORIGIN = process.env.WEB_ORIGIN || 'http://127.0.0.1:8775';
const json = f => JSON.parse(readFileSync(new URL(`../../../web/data/${f}`, import.meta.url), 'utf8'));
const c = await connect(), failures = []; let count = 0;
const js = code => evalJs(c, code);
const check = (value, label, extra) => { count++; console.log(`${value ? 'PASS' : 'FAIL'} | ${label}`); if (!value) { failures.push(label); if (extra !== undefined) console.log('   ', JSON.stringify(extra)); } };
const until = async expr => { for (let i = 0; i < 120; i++) { if (await js(`return !!(${expr})`)) return; await sleep(60); } throw new Error('Timeout: ' + expr); };
const go = async (hash, lab = '&lab=units', ver = 'krv') => {
  await c.send('Page.navigate', { url: 'about:blank' });
  await c.send('Page.navigate', { url: `${ORIGIN}/?map=simple&ver=${ver}${lab}#${hash}` });
  const [book, ch] = hash.split('.');
  await until(`window.__antilego?.state.data?.chapter === ${Number(ch)} && window.__antilego.state.book === "${book}"`);
  if (lab.includes('units')) await until(`window.__labUnits?.chapter === "${ver}:${book}.${ch}"`);
};
const mark = (v, t) => `[...document.querySelectorAll('.verse[data-v="${v}"] .unit')].find(x => x.textContent === ${JSON.stringify(t)})`;
const note = () => js(`const n = document.querySelectorAll('.unit-note'); return n.length === 1 ? { text: n[0].innerText, verse: Number(n[0].previousElementSibling?.dataset.v) } : { count: n.length };`);

await c.send('Runtime.enable');
const errorsFrom = c.events.length;
try {
  await metrics(c, { width: 1280, height: 900 });
  // 1) 표시가 없으면 단위 파일을 요청하지 않는다
  let from = c.events.length;
  await go('Gen.6', '');
  await sleep(200);
  const asked = () => c.events.slice(from).filter(e => e.method === 'Network.requestWillBeSent' && /units/.test(e.params.request.url)).map(e => new URL(e.params.request.url).pathname);
  check(asked().length === 0 && await js('return !document.querySelector(".unit, .unit-live") && !window.__labUnits'), '표시가 없으면 단위 자료 요청도 화면 변화도 없음', asked());

  // 2) 시연 장마다 데이터의 표시가 모두 붙고, 본문 글자와 지명은 그대로다
  const marks = json('lab/units/krv.json'), names = [];
  for (const chap of ['Gen.6', 'Exod.25', 'Num.7', 'Ezek.40', 'Matt.18', 'Matt.20', 'John.11', 'Acts.27', 'Rev.21']) {
    from = c.events.length;
    await go(chap);
    const [book, ch] = chap.split('.'), data = json(`krv/books/${book}/${ch}.json`);
    const got = await js(`const m = await import('/lab/annotate.js');
      return { applied: __labUnits.applied, skipped: __labUnits.skipped, places: document.querySelectorAll('#verses button.place').length,
        marks: [...document.querySelectorAll('.unit')].map(x => x.textContent),
        texts: [...document.querySelectorAll('.verse')].map(p => m.verseText(p).text) };`);
    const want = marks[chap].map(r => r[2]);
    const ok = got.applied === want.length && got.skipped === 0 && got.marks.join('|') === want.join('|')
      && got.texts.join('\n') === data.verses.map(v => v.text).join('\n') && got.places === data.verses.reduce((n, v) => n + (v.mentions || []).length, 0);
    if (!ok) names.push([chap, got.applied, want.length, got.skipped]);
  }
  check(!names.length, '시연 장: 표시가 데이터와 같고 본문 글자와 지명은 그대로', names);
  check(asked().filter(p => p.endsWith('.json')).length === 2, '한 역본에서 단위 자료는 두 파일만 받음', asked());

  // 3) 누르면 그 절 바로 아래에 풀이가 하나 펼쳐진다
  await go('Gen.6');
  await js(`${mark(15, '삼백 규빗')}.click()`);
  let n = await note();
  check(n.verse === 15 && /삼백 규빗/.test(n.text) && /약 130~160m/.test(n.text) && /한 규빗은 약 45~52cm입니다/.test(n.text) && /크기는 자료에 따라 다릅니다/.test(n.text) && /근거: ISBE\(1915\)/.test(n.text), '누르면 절 아래에 범위·셈한 값·근거', n);
  check(await js(`const el = ${mark(15, '삼백 규빗')}; return el.getAttribute('aria-expanded') === 'true' && document.getElementById(el.getAttribute('aria-controls')) === document.querySelector('.unit-note') && /삼백 규빗/.test(document.querySelector('.unit-live').textContent)`), '펼침 상태와 알림 글');
  await js(`${mark(16, '한 규빗')}.click()`);
  n = await note();
  check(n.verse === 16 && await js(`return document.querySelectorAll('.unit[aria-expanded="true"]').length === 1`), '다른 말을 누르면 풀이는 하나만 옮겨 감', n);
  await js(`${mark(16, '한 규빗')}.click()`);
  check((await note()).count === 0, '같은 말을 다시 누르면 접힘');

  // 4) 키보드: Enter·Space로 펼치고, Esc는 풀이만 닫으며 초점이 돌아온다
  await js(`${mark(15, '오십 규빗')}.focus()`);
  await key(c, 'Enter'); n = await note();
  check(n.verse === 15 && /약 22~26m/.test(n.text), 'Enter로 펼침', n);
  await js('if (!__antilego.state.open) __antilego.setPanel(true)');
  await js(`${mark(15, '오십 규빗')}.focus()`);
  await key(c, 'Escape');
  check(await js(`return !document.querySelector('.unit-note') && __antilego.state.open && document.activeElement === ${mark(15, '오십 규빗')}`), 'Esc는 풀이만 닫고 지도는 그대로, 초점 유지');
  await key(c, ' ');
  check((await note()).verse === 15, 'Space로 펼침');
  await js(`document.querySelector('.unit-x').click()`);
  check(await js(`return !document.querySelector('.unit-note') && document.activeElement === ${mark(15, '오십 규빗')}`), '닫기 단추로 접으면 초점이 돌아옴');
  await key(c, 'Escape');
  check(await js('return !__antilego.state.open'), '풀이가 없으면 Esc는 원래대로 지도를 닫음');

  // 5) 장을 옮기면 풀이가 남지 않는다. 표시가 없는 장도 조용히 지나간다
  await js(`${mark(15, '삼백 규빗')}.click()`);
  await js('location.hash = "#Matt.18"'); await until('__labUnits.chapter === "krv:Matt.18"');
  check(await js('return !document.querySelector(".unit-note") && document.querySelector(".unit-live").textContent === ""'), '장을 옮기면 풀이가 사라짐');
  await js(`${mark(24, '일만 달란트')}.click()`); n = await note();
  check(/품꾼의 20만 년 품삯쯤/.test(n.text) && /육천 데나리온/.test(n.text) && !/원화|만원|달러/.test(n.text), '돈은 품꾼의 품삯으로만 풀이', n);
  await js('location.hash = "#Ps.23"'); await until('__labUnits.chapter === "krv:Ps.23"');
  check(await js('return !document.querySelector(".unit") && document.querySelectorAll(".verse").length === 6'), '단위가 없는 장');

  // 영어 역본: 표시가 데이터와 같고, 풀이에 단위의 우리말 이름이 함께 나온다. 자료가 없는 역본(ESV)에는 표시도 요청도 없다
  for (const [ver, chap, v, t, want] of [['kjv', 'Exod.25', 10, 'two cubits and a half', /two cubits and a half\s+규빗 · 약 1\.1~1\.3m/], ['bsb', 'Matt.18', 24, 'ten thousand talents', /ten thousand talents\s+달란트 · 품꾼의 20만 년 품삯쯤/]]) {
    await go(chap, '&lab=units', ver);
    const [book, ch] = chap.split('.'), data = json(`${ver}/books/${book}/${ch}.json`), rows = json(`lab/units/${ver}.json`)[chap];
    const r = await js(`const m = await import('/lab/annotate.js'); ${mark(v, t)}.click();
      return { marks: [...document.querySelectorAll('.unit')].map(x => x.textContent).join('|'), texts: [...document.querySelectorAll('.verse')].map(p => m.verseText(p).text).join('\\n'), note: document.querySelector('.unit-note')?.innerText }`);
    check(r.marks === rows.map(x => x[2]).join('|') && r.texts === data.verses.map(x => x.text).join('\n') && want.test(r.note), `${ver.toUpperCase()} ${chap}: 표시와 풀이`, { ...r, texts: undefined });
  }
  from = c.events.length;
  await js(`document.dispatchEvent(new CustomEvent('antilego:chapter', { detail: { book: 'Matt', ch: 18, ver: 'esv' } })); await new Promise(r => setTimeout(r, 200));`);
  check(asked().length === 0 && await js('return !document.querySelector(".unit")'), '자료가 없는 역본(ESV)에는 표시도 요청도 없음', asked());

  // 6) 지명과 함께: 지명 단추는 그대로 눌린다
  await go('Acts.1');
  check(await js(`document.querySelector('.verse[data-v="12"] button.place').click(); await new Promise(r => setTimeout(r, 300)); return !!__antilego.state.sel && !!${mark(12, '안식일에 가기 알맞은 길')}`), '같은 절의 지명 선택이 그대로 동작');

  // 7) 다른 실험 기능과 함께: 먼저 붙은 표시는 건너뛰고, 나중에 걷혀도 깨지지 않는다
  await go('Exod.25');
  const shared = await js(`
    const m = await import('/lab/annotate.js'), p = document.querySelector('.verse[data-v="10"]'), text = m.verseText(p).text;
    const mk = () => document.createElement('span'), at = m.findAll(text, '이 규빗 반');
    const units = () => [...p.querySelectorAll('.unit')].map(x => x.textContent), before = units();
    // (가) 다른 기능이 먼저 붙인 자리: 단위를 다시 붙여도 그 자리는 비워 두고, 절에 다른 표지를 더하지 않는다
    m.unannotate(p, 'units'); m.annotate(p, at, mk, 'model3d');
    document.dispatchEvent(new CustomEvent('antilego:chapter', { detail: { book: 'Exod', ch: 25, ver: 'krv' } }));
    for (let i = 0; i < 60 && units().length !== before.length - 1; i++) await new Promise(r => setTimeout(r, 50));
    const later = units(), extra = p.textContent.replace(/^\\d+/, '').trim() === text.trim() && p.children.length === before.length + 1;
    // (나) 풀이를 펼친 뒤 다른 기능이 그 표시를 걷어 간 자리: 풀이만 닫을 수 있고 나머지 표시는 그대로 동작한다
    const mine = [...p.querySelectorAll('.unit')].find(x => x.textContent === '일 규빗 반'); mine.click();
    const opened = document.querySelectorAll('.unit-note').length;
    mine.replaceWith(document.createTextNode(mine.textContent)); p.normalize();
    document.querySelector('.unit-x').click();
    const closed = !document.querySelector('.unit-note');
    p.querySelector('.unit').click();
    return { before, later, extra, opened, closed, again: document.querySelector('.unit-note')?.innerText || '', same: m.verseText(p).text === text };`);
  check(shared.before.includes('이 규빗 반') && !shared.later.includes('이 규빗 반') && shared.later.length === shared.before.length - 1 && shared.extra, '다른 기능이 먼저 붙은 자리는 건너뛰고 다른 표지로 다시 보이지 않음', shared);
  check(shared.opened === 1 && shared.closed && /규빗/.test(shared.again) && shared.same, '펼친 표시가 걷혀도 풀이를 닫을 수 있고 나머지는 그대로 동작', shared);

  // 8) 모바일 폭: 가로로 넘치지 않고, 펼친 풀이가 화면 안에 보인다. 표시에 밑줄이 없다
  await metrics(c, { width: 390, height: 844, mobile: true });
  for (const [chap, v, t] of [['Exod.38', 25, '일천 칠백 칠십 오 세겔'], ['Rev.21', 17, '일백 사십 사 규빗'], ['Matt.27', 45, '제 육시']]) {
    await go(chap);
    await js(`const el = ${mark(v, t)}; el.scrollIntoView({ block: 'end' }); el.click()`);
    await sleep(500);
    const r = await js(`const b = document.querySelector('.unit-note').getBoundingClientRect(); return { over: document.documentElement.scrollWidth - innerWidth, left: b.left, right: b.right, top: b.top, bottom: b.bottom, w: innerWidth, h: innerHeight, line: getComputedStyle(document.querySelector('.unit')).textDecorationLine }`);
    check(r.over <= 0 && r.left >= 0 && r.right <= r.w && r.top >= 0 && r.bottom <= r.h && r.line === 'none', `모바일 ${chap}: 넘침 없음, 풀이가 화면 안, 밑줄 없음`, r);
  }
  // 지도 시트를 연 채로도 풀이가 시트와 떠 있는 단추에 가리지 않는다
  await go('Exod.38');
  await js(`if (!__antilego.state.open) __antilego.setPanel(true); await new Promise(r => setTimeout(r, 450));
    const el = ${mark(25, '일천 칠백 칠십 오 세겔')}; el.scrollIntoView({ block: 'center' }); el.click()`);
  await sleep(600);
  const seen = await js(`const n = document.querySelector('.unit-note').getBoundingClientRect(), at = (x, y) => !!document.elementFromPoint(x, y)?.closest('.unit-note');
    return { bottom: n.bottom, sheet: document.getElementById('panel').getBoundingClientRect().top, clear: at(n.left + 20, n.bottom - 4) && at(n.right - 20, n.bottom - 4), word: ${mark(25, '일천 칠백 칠십 오 세겔')}.getBoundingClientRect().top }`);
  check(seen.sheet < 844 && seen.bottom <= seen.sheet && seen.clear && seen.word >= 48, '모바일에서 지도 시트를 연 채로도 풀이와 누른 말이 보임', seen);
  await js('__antilego.setPanel(false)');

  // 9) 움직임 줄이기 설정을 따른다
  await c.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  check(await js('return getComputedStyle(document.querySelector(".unit-note")).animationName === "none"'), '움직임 줄이기에서 움직임 없음');
  await c.send('Emulation.setEmulatedMedia', { features: [] });

  // 10) 본문 치수(model3d)와 함께 켠 화면. 그 기능이 이 갈래에 있을 때만 본다. 어느 쪽 표시가 이기는지는 정하지 않는다
  if (existsSync(new URL('../../../web/lab/model3d.js', import.meta.url))) {
    await metrics(c, { width: 1280, height: 900 });
    for (const labs of ['model3d,units', 'units,model3d']) {
      await go('Exod.25', `&lab=${labs}`);
      await until('document.querySelector(".m3d-mark, .m3d-vmark")');
      const r = await js(`const m = await import('/lab/annotate.js');
        const all = [...document.querySelectorAll('#verses .unit, #verses .m3d-mark, #verses .place')];
        return { started: __antilegoLabs.started, nested: all.filter(x => all.some(y => y !== x && y.contains(x))).length,
          units: document.querySelectorAll('.unit').length, dims: document.querySelectorAll('.m3d-mark').length, line: getComputedStyle(document.querySelector('.unit')).textDecorationLine,
          texts: [...document.querySelectorAll('.verse')].map(p => m.verseText(p).text) }`);
      check(r.started.includes('units') && r.started.includes('model3d') && r.nested === 0 && r.units > 0 && r.dims > 0 && r.line === 'none'
        && r.texts.join('\n') === json('krv/books/Exod/25.json').verses.map(v => v.text).join('\n'), `?lab=${labs}: 표시가 서로 겹치지 않고 본문 글자 그대로`, { ...r, texts: undefined });
      await js(`document.querySelector('.m3d-mark').click(); await new Promise(r => setTimeout(r, 400));
        const el = ${mark(39, '한 달란트')}; el.scrollIntoView({ block: 'center' }); el.focus(); el.click()`);
      const both = await js('return document.body.classList.contains("m3d-open") && !!document.querySelector(".unit-note")');
      await key(c, 'Escape');
      const one = await js('return document.body.classList.contains("m3d-open") && !document.querySelector(".unit-note")');
      await key(c, 'Escape');
      check(both && one && await js('return !document.body.classList.contains("m3d-open")'), `?lab=${labs}: 풀이와 치수 패널이 함께 열리고 Esc는 하나씩 닫음`, { both, one });
    }
  } else console.log('SKIP | 본문 치수(model3d)가 이 갈래에 없어 함께 켠 화면은 보지 않음');

  const errors = c.events.slice(errorsFrom).filter(e => e.method === 'Runtime.exceptionThrown' || e.method === 'Runtime.consoleAPICalled' && e.params.type === 'error');
  check(errors.length === 0, `JS 예외·console.error ${errors.length}건`, errors.slice(0, 2));
  console.log(`Units browser: ${count - failures.length}/${count} PASS`);
  if (failures.length) process.exitCode = 1;
} finally { await metrics(c, { width: 1280, height: 900 }).catch(() => {}); c.close(); }
