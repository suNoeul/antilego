// 인물 각주(?lab=people) 브라우저 검사. 외부망 없이 전용 Chrome에서 돈다.
// run.mjs가 WEB_ORIGIN과 CDP_PORT를 넘긴다. SHOTS_DIR을 주면 화면을 저장한다.
import { readFile } from 'node:fs/promises';
import { connect, evalJs, clickSel, metrics, goTo, sleep, key, shot, mockFetch, clearMocks } from '../../09-a11y-esv/verify/cdp.mjs';

const ORIGIN = process.env.WEB_ORIGIN || 'http://127.0.0.1:8765';
const krv = async (book, ch) => JSON.parse(await readFile(new URL(`../../../web/data/krv/books/${book}/${ch}.json`, import.meta.url)));
const c = await connect();
const js = src => evalJs(c, src);
let pass = 0, fail = 0;
const check = (name, ok, got) => { ok ? pass++ : fail++; console.log(`${ok ? 'PASS' : 'FAIL'} | ${name}${ok ? '' : ' — ' + JSON.stringify(got)}`); };
const until = async src => { for (let i = 0; i < 100; i++) { const v = await js(src); if (v) return v; await sleep(70); } return null; };
const errors = [];
let quiet = false;                                  // 일부러 실패시키는 검사 동안에는 네트워크 오류를 세지 않는다
c.on(m => {
  if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
  if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(m.params.args.map(a => a.value).join(' '));
  if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error' && !quiet) errors.push(m.params.entry.text + ' ' + (m.params.entry.url || ''));
});
await c.send('Runtime.enable'); await c.send('Log.enable');

// 앱은 처음 연 화면을 저장해 두고 다음에도 그대로 쓴다. 시스템 값과 저장된 값을 함께 바꾼다.
const theme = async value => {
  await c.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value }] });
  if (await js(`return !!window.__antilego`)) await js(`window.__antilego.ls.set('theme', '${value}'); return 1`);
};
const load = async (hash, lab = true) => {
  await goTo(c, 'about:blank');
  await goTo(c, `${ORIGIN}/?map=simple${lab ? '&lab=people' : ''}${hash}`);
  return until(lab ? `return document.querySelectorAll('#verses .person').length` : `return document.querySelectorAll('.verse').length`);
};
const pick = (v, name, nth = 0) => `[...document.querySelectorAll('.verse[data-v="${v}"] .person')].filter(w => w.textContent === '${name}')[${nth}]`;
const press = async (v, name, nth = 0) => {        // 화면 가운데로 옮긴 뒤 진짜 마우스로 누른다
  await js(`${pick(v, name, nth)}.scrollIntoView({ block: 'center' }); for (const o of document.querySelectorAll('[data-t]')) delete o.dataset.t; ${pick(v, name, nth)}.dataset.t = 1; return 1`);
  await clickSel(c, '[data-t]');
  return js(`const k = document.querySelector('.person-card'); return k && k.innerText.replace(/\\s+/g, ' ')`);
};
const rect = sel => js(`const r = document.querySelector('${sel}')?.getBoundingClientRect(); return r && { left: r.left, right: r.right, top: r.top, bottom: r.bottom, height: r.height, width: r.width }`);
const goRef = async ref => { await js(`[...document.querySelectorAll('.person-ref')].find(b => b.dataset.ref === '${ref}').scrollIntoView({ block: 'nearest' }); return 1`);
  await clickSel(c, `.person-ref[data-ref="${ref}"]`); };
const visible = v => js(`const r = document.querySelector('.verse[data-v="${v}"]').getBoundingClientRect(); return r.top >= 40 && r.bottom <= innerHeight`);
const focused = () => js(`const a = document.activeElement; return { text: a.textContent.trim().slice(0, 30), cls: a.className, v: Number(a.closest('.verse')?.dataset.v) || null, at: a.dataset.at || null }`);
const roundTrip = async (v, name, ref) => {
  await press(v, name);
  const from = await js(`return { hash: location.hash, y: scrollY, at: document.querySelector('[data-t]').dataset.at }`), [book, ch, n] = ref.split('.');
  await js(`document.querySelectorAll('.person-ch').forEach(d => { d.open = true; }); return 1`);
  await goRef(ref);
  await until(`return location.hash === '#${book}.${ch}' && document.activeElement.classList.contains('person')`);
  const there = (await focused()).v === +n && await visible(+n);
  await clickSel(c, '.people-return');
  await until(`return location.hash === '${from.hash}' && document.activeElement.classList.contains('person')`);
  const back = await js(`return { hash: location.hash, y: scrollY, at: document.activeElement.dataset.at }`);
  return { ok: there && back.hash === from.hash && Math.abs(back.y - from.y) <= 2 && back.at === from.at, there, from, back };
};
const contrast = sel => js(`
  const rgb = t => { const x = document.createElement('canvas').getContext('2d', { willReadFrequently: true }); x.fillStyle = '#000'; x.fillStyle = t; x.fillRect(0, 0, 1, 1); return [...x.getImageData(0, 0, 1, 1).data].slice(0, 3); };
  const lum = p => { const [r, g, b] = p.map(v => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; };
  // 반투명한 바탕(누른 이름, 지금 절)은 뒤의 바탕 위에 겹쳐 칠해서 잰다.
  const e = document.querySelector('${sel}'), backs = []; for (let b = e; b; b = b.parentElement) backs.unshift(getComputedStyle(b).backgroundColor);
  const x2 = document.createElement('canvas').getContext('2d', { willReadFrequently: true }); for (const b of ['#fff', ...backs]) { x2.fillStyle = b; x2.fillRect(0, 0, 1, 1); }
  const [x, y] = [lum(rgb(getComputedStyle(e).color)), lum([...x2.getImageData(0, 0, 1, 1).data].slice(0, 3))].sort((p, q) => q - p);
  return +((x + .05) / (y + .05)).toFixed(2)`);

try {
  await theme('light'); await metrics(c, { width: 1280, height: 860 });

  // --- 실험 표시가 없을 때
  await load('#Judg.6', false);
  const plain = await js(`return { places: [...document.querySelectorAll('#verses .place')].map(b => b.dataset.p + b.textContent), h: document.getElementById('verses').offsetHeight,
    asked: performance.getEntriesByType('resource').map(r => r.name).filter(n => /people/.test(n)), marks: document.querySelectorAll('.person, .people-return, .attr-people').length }`);
  check('표시가 없으면 인물 자료를 받지 않고 화면에 아무것도 더하지 않는다', plain.asked.length === 0 && plain.marks === 0, plain);

  // --- 본문 표시
  const n = await load('#Judg.6');
  const on = await js(`return { places: [...document.querySelectorAll('#verses .place')].map(b => b.dataset.p + b.textContent), h: document.getElementById('verses').offsetHeight,
    asked: performance.getEntriesByType('resource').map(r => new URL(r.name).pathname).filter(n => /data\\/lab/.test(n)),
    nested: document.querySelectorAll('.place .person, .person .place, .person .person').length,
    lines: [...new Set([...document.querySelectorAll('.person')].map(w => getComputedStyle(w).textDecorationLine))],
    colors: [getComputedStyle(document.querySelector('.person')).color, getComputedStyle(document.querySelector('.place')).color, getComputedStyle(document.querySelector('.verse')).color],
    texts: [...document.querySelectorAll('.verse')].map(p => [...p.childNodes].filter(x => !x.classList?.contains('vnum')).map(x => x.textContent).join('')) }`);
  const src = await krv('Judg', 6);
  check(`사사기 6장에서 사람 이름 ${n}곳을 누를 수 있다`, n === 25, n);
  check('본문 글자는 그대로다', JSON.stringify(on.texts) === JSON.stringify(src.verses.map(v => v.text)));
  check('지명 표시는 그대로이고 인물 표시와 겹치지 않는다', JSON.stringify(on.places) === JSON.stringify(plain.places) && on.nested === 0, on.nested);
  check('표시를 붙여도 본문 높이(줄바꿈)가 달라지지 않는다', on.h === plain.h, [plain.h, on.h]);
  check('밑줄이 없고 지명·본문과 색이 다르다', on.lines.join() === 'none' && new Set(on.colors).size === 3, [on.lines, on.colors]);
  check('그 책의 인물 자료 한 파일만 받는다', on.asked.length === 1 && on.asked[0].endsWith('/lab/people/krv/Judg.json'), on.asked);
  check('꼬리말에 자료 출처와 라이선스가 있다', (await js(`return document.querySelector('.attr-people').innerText`)).includes('TIPNR (CC BY 4.0)'));

  // --- 카드
  let card = await press(11, '기드온');
  check('기드온 카드: 이름, 영어 이름, 누구의 아들, 다른 이름', /^× 기드온 Gideon 요아스의 아들 다른 이름 여룹바알, 여룹베셋/.test(card || ''), card);
  check('기드온 카드: 처음 나오는 곳과 이 책에서 나오는 절', /처음 나오는 곳 이 절/.test(card) && /사사기에서 \d+개 절에 나옵니다/.test(card), card);
  let at = await rect('.person-card'), from = await rect('[data-t]');
  check('카드가 누른 이름 바로 곁에 열리고 화면 안에 있다', Math.min(Math.abs(at.top - from.bottom), Math.abs(from.top - at.bottom)) <= 8
    && at.left <= from.left + 1 && at.right > from.left && at.top >= 48 && at.bottom <= 860, { at, from });
  const texts = ['.person[aria-expanded="false"]', '.person[aria-expanded="true"]', '.person-facts dt', '.person-ref[aria-current]', '.person-ref:not([aria-current])', '.person-alt', '.person-child'];
  const contrasts = async () => { const out = {}; for (const t of texts) out[t] = await contrast(t); return out; };
  const light = await contrasts();
  check('밝은 화면에서 이름과 카드 글자의 대비가 4.5 이상이다', Math.min(...Object.values(light)) >= 4.5, light);
  await shot(c, 'light-card.png');
  check('카드가 열리면 이름이 눌린 상태로 보이고 초점이 카드로 간다', (await js(`return document.querySelector('[data-t]').getAttribute('aria-expanded')`)) === 'true' && (await focused()).cls === 'person-card', await focused());
  card = await press(11, '요아스');
  check('이름이 같은 다른 사람을 한 줄로 가른다', card.includes('다른 요아스: 아하시야의 아들(왕하 11:2), 여호아하스의 아들(왕하 13:9), 왕상 22:26에 나오는 사람, 그 밖에 4명')
    && await js(`return document.querySelectorAll('.person-card').length`) === 1, card);
  await shot(c, 'light-homonym.png');
  await clickSel(c, '.verse[data-v="13"] .vnum');
  check('카드 밖을 누르면 닫힌다', !(await js(`return !!document.querySelector('.person-card')`)));

  // --- 다른 절로 갔다가 돌아오기
  await press(11, '기드온');
  const before = await js(`return { y: scrollY, at: document.querySelector('[data-t]').dataset.at }`);
  await js(`document.querySelectorAll('.person-ch').forEach(d => { d.open = true; }); return 1`);
  await goRef('Judg.8.22');
  await until(`return location.hash === '#Judg.8' && document.querySelector('.verse[data-v="22"] .person') && document.activeElement.classList.contains('person')`);
  let f = await focused();
  check('다른 장의 절을 누르면 그 절로 옮기고 그 사람의 이름에 초점이 간다', f.v === 22 && /기드온|여룹바알/.test(f.text) && await visible(22), f);
  let bar = await js(`const b = document.querySelector('.people-return'); return { shown: !!b.offsetParent, text: b.textContent, panel: window.__antilego.state.open }`);
  check('"읽던 곳으로"가 보이고 지도 패널은 그대로 닫혀 있다', bar.shown && bar.text === '← 읽던 곳으로 · 사사기 6장' && !bar.panel, bar);
  await shot(c, 'light-moved.png');
  await press(22, '기드온'); await goRef('Judg.8.4'); await sleep(200);
  check('같은 장 안에서 한 번 더 옮겨도 처음 읽던 곳을 기억한다', (await visible(4)) && (await js(`return document.querySelector('.people-return').textContent`)).endsWith('사사기 6장'));
  await clickSel(c, '.people-return');
  await until(`return location.hash === '#Judg.6' && document.activeElement.classList.contains('person')`);
  let back = await js(`return { y: scrollY, at: document.activeElement.dataset.at, bar: document.querySelector('.people-return').hidden, said: document.getElementById('reading-status').textContent }`);
  check('읽던 곳으로 돌아오면 자리와 초점이 그대로다', Math.abs(back.y - before.y) <= 2 && back.at === before.at && back.bar && back.said === '사사기 6장, 읽던 곳으로 돌아왔습니다.', { before, back });

  // --- 지도 쪽의 "읽던 곳으로"와 함께 쓸 때
  const bars = () => js(`return [...document.querySelectorAll('.reading-return')].filter(b => b.offsetParent).map(b => b.id || 'people')`);
  await press(11, '기드온'); await js(`document.querySelectorAll('.person-ch').forEach(d => { d.open = true; }); return 1`); await goRef('Judg.8.22');
  await until(`return location.hash === '#Judg.8' && document.activeElement.classList.contains('person')`);
  await js(`window.__antilego.readingTrail.visit({ book: 'Judg', ch: 7, v: 1 }); return 1`);
  await until(`return location.hash === '#Judg.7' && document.querySelector('#verses .person')`); await sleep(200);
  const both = await bars();
  await clickSel(c, '#reading-return'); await until(`return location.hash === '#Judg.8' && document.querySelector('#verses .person')`); await sleep(200);
  const inner = await bars();
  await clickSel(c, '.people-return'); await until(`return location.hash === '#Judg.6' && document.activeElement.classList.contains('person')`);
  check('인물 → 지명 순서로 옮기면 돌아가기 줄은 하나씩만 보이고, 차례로 돌아온다', both.join() === 'reading-return' && inner.join() === 'people' && !(await bars()).length, { both, inner });
  await js(`window.__antilego.readingTrail.visit({ book: 'Judg', ch: 7, v: 1 }); return 1`);
  await until(`return location.hash === '#Judg.7' && document.querySelector('#verses .person')`); await sleep(200);
  await js(`document.querySelector('#verses .person').click(); return 1`);
  await js(`[...document.querySelectorAll('.person-ref')].find(b => b.dataset.ref.startsWith('Judg.8.')).click(); return 1`);
  await until(`return location.hash === '#Judg.8' && document.activeElement.classList.contains('person')`);
  const kept = await bars();
  await clickSel(c, '#reading-return'); await until(`return location.hash === '#Judg.6' && document.querySelector('#verses .person')`); await sleep(200);
  check('지도 쪽에서 이미 떠난 자리가 있으면 그 자리로 돌아온다', kept.join() === 'reading-return' && !(await bars()).length, kept);
  await js(`window.__antilego.setPanel(false); return 1`); await sleep(300);

  // --- 키보드
  await js(`${pick(13, '기드온')}.focus(); return 1`);
  await key(c, 'Enter');
  check('Enter로 연다', (await focused()).cls === 'person-card', await focused());
  await key(c, 'Escape');
  f = await focused();
  check('Esc로 닫으면 누른 이름으로 돌아온다', f.v === 13 && !(await js(`return !!document.querySelector('.person-card')`)), f);
  await key(c, ' ');
  check('Space로 열고, 화면은 내려가지 않는다', !!(await js(`return !!document.querySelector('.person-card')`)));
  await key(c, 'Tab');
  check('첫 탭은 닫기 단추로 간다', (await focused()).cls === 'person-x', await focused());
  for (let i = 0; i < 40 && await js(`return !!document.querySelector('.person-card')`); i++) await key(c, 'Tab');
  f = await focused();
  check('탭으로 카드 끝을 벗어나면 닫히고 누른 이름으로 돌아온다', f.v === 13 && f.text === '기드온', f);
  await js(`window.__antilego.setPanel(true); return 1`); await sleep(400);
  await press(11, '기드온'); await key(c, 'Escape');
  check('지도가 열려 있어도 Esc는 카드만 닫는다', await js(`return window.__antilego.state.open && !document.querySelector('.person-card')`));
  await press(11, '기드온'); at = await rect('.person-card'); const wide = await rect('article.read');
  check('지도가 열려 본문이 좁아져도 카드는 본문 칸 안에 있다', at.left >= wide.left - 1 && at.right <= wide.right + 1, { at, wide });
  await key(c, 'Escape'); await js(`window.__antilego.setPanel(false); return 1`); await sleep(300);
  await js(`${pick(13, '기드온')}.focus(); return 1`); await key(c, 'Enter'); await key(c, 'g'); await sleep(200);
  check('카드가 열린 채 성경 찾기를 열면 카드는 닫힌다', await js(`return window.__antilego.pick.open && !document.querySelector('.person-card')`));
  await key(c, 'Escape');

  // --- 여러 장에 나오는 사람, 한 번만 나오는 사람
  await load('#1Sam.17');
  card = await press(12, '다윗');
  check('많이 나오는 사람은 장마다 접고, 지금 장만 펴 둔다', await js(`const d = [...document.querySelectorAll('details.person-ch')]; return d.length > 10 && d.filter(x => x.open).length === 1 && d.find(x => x.open).textContent.startsWith('17장 · ')`), card?.slice(0, 80));
  const now = await rect('.person-ref[aria-current]'), box = await rect('.person-verses');
  check('지금 읽는 절이 목록에서 바로 보인다', now.top >= box.top - 1 && now.bottom <= box.bottom + 1, { now, box });
  check('다윗이 처음 나오는 곳은 룻기다', /이새의 아들 처음 나오는 곳 룻기 4:17/.test(card), card?.slice(0, 80));
  await goRef('Ruth.4.17');
  await until(`return location.hash === '#Ruth.4' && document.activeElement.classList.contains('person')`);
  check('다른 책의 첫 자리로도 간다', (await focused()).v === 17 && await visible(17), await focused());
  card = await press(17, '이새');
  await key(c, 'Escape');
  await load('#Judg.7');
  card = await press(10, '부라');
  check('한 책에서 한 절씩만 나오는 사람도 카드가 깨지지 않는다', /^× 부라 Purah/.test(card || '') && /사사기에서/.test(card), card);

  // --- 어두운 화면
  await theme('dark'); await load('#Judg.6');
  await press(11, '기드온');
  const dark = await contrasts();
  check('어두운 화면에서도 대비가 4.5 이상이다', (await js(`return document.documentElement.dataset.theme`)) === 'dark' && Math.min(...Object.values(dark)) >= 4.5, dark);
  console.log('     대비(밝음/어두움): ' + texts.map(t => `${t} ${light[t]}/${dark[t]}`).join(' · '));
  await shot(c, 'dark-card.png');
  await key(c, 'Escape');
  let trip = await roundTrip(11, '기드온', 'Judg.7.1');
  check('어두운 화면에서 누르기 → 다른 장의 절 → 읽던 곳으로', trip.ok, trip);

  // --- 모바일
  await theme('light'); await metrics(c, { width: 390, height: 844, mobile: true });
  await load('#Judg.9');
  for (const [v, name] of [[1, '여룹바알'], [1, '아비멜렉'], [5, '요담'], [57, '요담']]) {
    await press(v, name); at = await rect('.person-card');
    const over = await js(`return document.documentElement.scrollWidth - innerWidth`), fabs = await rect('.fabs');
    check(`모바일 ${v}절 ${name}: 카드가 화면 안에 있고 가로로 넘치지 않는다`, at.left >= 0 && at.right <= 390 && at.top >= 48 && at.bottom <= fabs.top && over <= 0, { at, over, fabs });
  }
  check('모바일에서 누르는 자리의 크기가 충분하다', await js(`return [...document.querySelectorAll('.person-card button')].filter(b => !b.closest('details:not([open])')).every(b => b.offsetHeight >= 38 && b.offsetWidth >= 38)`));
  await press(1, '아비멜렉'); await shot(c, 'mobile-card.png');
  await js(`window.scrollBy(0, 60); return 1`); await sleep(100);
  check('본문을 밀어 올려도 카드는 닫히지 않는다', await js(`return !!document.querySelector('.person-card')`));
  await js(`window.__antilego.setPanel(true); return 1`); await sleep(500);
  await press(1, '여룹바알'); at = await rect('.person-card');
  const sheet = await rect('#panel'), title = await rect('.person-name');
  check('지도 시트가 열려 있어도 카드의 머리와 절 목록이 시트 위에 보인다', title.top >= 48 && (await rect('.person-verses')).top + 40 < sheet.top, { at, sheet });
  await shot(c, 'mobile-sheet.png');
  await js(`window.__antilego.setPanel(false); return 1`); await sleep(300);
  await press(5, '요담'); await js(`return 1`);
  await goRef('Judg.9.57'); await sleep(250);
  check('모바일에서도 옮긴 뒤 읽던 곳으로 돌아올 수 있다', await js(`return !!document.querySelector('.people-return').offsetParent`) && await visible(57));
  await shot(c, 'mobile-moved.png');
  await clickSel(c, '.people-return'); await until(`return document.querySelector('.people-return').hidden`); await sleep(200);
  trip = await roundTrip(5, '여룹바알', 'Judg.6.32');
  check('모바일에서 누르기 → 다른 장의 절 → 읽던 곳으로', trip.ok, trip);

  // --- 다른 역본, 자료를 받지 못할 때
  await metrics(c, { width: 1280, height: 860 }); await load('#Judg.6');
  await js(`window.__antilego.setVersion('kjv'); return 1`);
  await until(`return document.querySelector('.verse[data-v="11"]')?.textContent.includes('Gideon')`); await sleep(200);
  await until(`return document.querySelectorAll('.person').length`);
  const kjv = JSON.parse(await readFile(new URL('../../../web/data/kjv/books/Judg/6.json', import.meta.url)));
  check('KJV에서도 본문 글자는 그대로이고 이름이 지명과 겹치지 않는다', JSON.stringify(await js(`return [...document.querySelectorAll('.verse')].map(p => [...p.childNodes].filter(x => !x.classList?.contains('vnum')).map(x => x.textContent).join(''))`)) === JSON.stringify(kjv.verses.map(v => v.text))
    && await js(`return document.querySelectorAll('.person').length > 15 && !document.querySelector('.place .person, .person .place')`));
  card = await press(11, 'Joash');
  check('KJV 카드는 본문의 영어 표기를 쓰고 한글 이름을 옆에 적는다', /^× Joash 요아스 처음 나오는 곳 이 절/.test(card || '') && card.includes('다른 Joash: Ahaziah의 아들(왕하 11:2)'), card);
  await key(c, 'Escape');
  await js(`window.__antilego.setVersion('bsb'); return 1`);
  await until(`return document.querySelector('.verse[data-v="11"]')?.textContent.includes('threshing wheat in a winepress') && document.querySelectorAll('.person').length`);
  card = await press(11, 'Gideon');
  check('BSB에서도 카드가 열린다', /^× Gideon 기드온 Joash의 아들 다른 이름 Jerubbaal/.test(card || ''), card);
  await shot(c, 'light-bsb.png');
  await key(c, 'Escape');
  await js(`window.__antilego.setVersion('krv'); return 1`);
  check('개역한글로 돌아오면 다시 표시한다', (await until(`return [...document.querySelectorAll('.person')].some(w => w.textContent === '기드온') && document.querySelectorAll('.person').length`)) === n);
  quiet = true;
  await mockFetch(c, '*data/lab/people/krv/Ruth.json*', () => ({ status: 500, body: '{}' }));
  await js(`window.__antilego.go('Ruth', 1); return 1`);
  await until(`return location.hash === '#Ruth.1' && document.querySelectorAll('.verse').length > 20`); await sleep(400);
  check('인물 자료를 받지 못해도 본문은 그대로 읽힌다', await js(`return document.querySelectorAll('.verse').length`) === (await krv('Ruth', 1)).verses.length && !(await js(`return document.querySelectorAll('.person').length`)));
  await clearMocks(c); await js(`window.__antilego.go('Ruth', 2); return 1`);
  check('다음 장에서 자료를 다시 받아 온다', !!(await until(`return location.hash === '#Ruth.2' && document.querySelectorAll('.person').length`)));
  quiet = false;
  check('JS 예외와 console.error가 없다', errors.length === 0, errors);
  console.log(`People browser: ${pass}/${pass + fail} ${fail ? 'FAIL' : 'PASS'}`);
  process.exitCode = fail ? 1 : 0;
} finally {
  await c.send('Emulation.setEmulatedMedia', { features: [] }).catch(() => {}); c.close();
}
