// 시연 화면을 찍는다(검사에는 들어가지 않는다). 미리보기 서버와 디버깅 포트를 연 Chrome이 있어야 한다.
//   SHOTS_DIR=spikes/18-units/shots WEB_ORIGIN=http://127.0.0.1:8775 CDP_PORT=… node spikes/18-units/verify/shots.mjs [이름 일부]
import { connect, evalJs, sleep, metrics, shot } from '../../09-a11y-esv/verify/cdp.mjs';
const ORIGIN = process.env.WEB_ORIGIN || 'http://127.0.0.1:8775', only = process.argv[2] || '';
const WIDE = { width: 1180, height: 760 }, PHONE = { width: 390, height: 844, mobile: true };
const SHOTS = [                                    // [파일, 화면, 테마, 장, 절, 누를 말, 역본]
  ['gen6-light', WIDE, 'light', 'Gen.6', 15, '삼백 규빗'], ['exod25-dark', WIDE, 'dark', 'Exod.25', 39, '한 달란트'],
  ['matt18-mobile-light', PHONE, 'light', 'Matt.18', 24, '일만 달란트'], ['matt20-mobile-dark', PHONE, 'dark', 'Matt.20', 3, '제 삼시'],
  ['john11-mobile-light', PHONE, 'light', 'John.11', 18, '오리'], ['acts27-light', WIDE, 'light', 'Acts.27', 28, '이십 길'],
  ['rev21-dark', WIDE, 'dark', 'Rev.21', 16, '일만 이천 스다디온'], ['num7-light', WIDE, 'light', 'Num.7', 13, '일백 삼십 세겔중'],
  ['ezek40-mobile-dark', PHONE, 'dark', 'Ezek.40', 5, '육척'],
  ['exod25-bsb-light', WIDE, 'light', 'Exod.25', 10, 'two and a half cubits', 'bsb'], ['matt18-kjv-mobile-dark', PHONE, 'dark', 'Matt.18', 28, 'an hundred pence', 'kjv'],
];
const c = await connect(), js = code => evalJs(c, code);
const until = async expr => { for (let i = 0; i < 150; i++) { if (await js(`return !!(${expr})`)) return; await sleep(60); } throw new Error('Timeout: ' + expr); };
try {
  for (const [name, size, theme, hash, v, t, ver] of SHOTS.filter(s => s[0].includes(only))) {
    await metrics(c, size);
    await c.send('Page.navigate', { url: 'about:blank' });
    await c.send('Page.navigate', { url: `${ORIGIN}/?map=simple&lab=units&ver=${ver || 'krv'}#${hash}` });
    await until(`window.__labUnits?.chapter === "${ver || 'krv'}:${hash}"`);
    await js(`if (__antilego.state.open) __antilego.setPanel(false); document.documentElement.dataset.theme = ${JSON.stringify(theme)};
      const el = [...document.querySelectorAll('.verse[data-v="${v}"] .unit')].find(x => x.textContent === ${JSON.stringify(t)});
      el.scrollIntoView({ block: 'center' }); el.click(); el.blur();`);
    await sleep(500);
    await shot(c, `${name}.png`);
    console.log(name);
  }
} finally { c.close(); }
