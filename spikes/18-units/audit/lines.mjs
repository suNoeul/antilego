// "읽던 자리에서 한 줄로 충분한가"를 잰다. 실제 화면에서 모든 표시를 눌러, 설명이 몇 줄인지와 누른 말에서 풀이까지의 거리를 센다.
// 미리보기 서버와 디버깅 포트를 연 Chrome이 있어야 한다(검사에는 들어가지 않는다).
//   WEB_ORIGIN=http://127.0.0.1:8775 CDP_PORT=… node spikes/18-units/audit/lines.mjs [krv|kjv|bsb]
import { readFileSync } from 'node:fs';
import { connect, evalJs, sleep, metrics } from '../../09-a11y-esv/verify/cdp.mjs';
const ORIGIN = process.env.WEB_ORIGIN || 'http://127.0.0.1:8775', ver = process.argv[2] || 'krv';
const marks = JSON.parse(readFileSync(new URL(`../../../web/data/lab/units/${ver}.json`, import.meta.url), 'utf8'));
const c = await connect(), js = code => evalJs(c, code), share = (a, f) => `${(a.filter(f).length / a.length * 100).toFixed(0)}%`;
const until = async expr => { for (let i = 0; i < 300; i++) { if (await js(`return !!(${expr})`)) return; await sleep(20); } throw new Error('Timeout: ' + expr); };
let bad = 0;
try {
  for (const [name, size] of [['넓은 화면(본문 640px)', { width: 1180, height: 800 }], ['모바일(390px)', { width: 390, height: 844, mobile: true }]]) {
    await metrics(c, size);
    await c.send('Page.navigate', { url: 'about:blank' });
    await c.send('Page.navigate', { url: `${ORIGIN}/?map=simple&ver=${ver}&lab=units#Ps.23` });
    await until(`window.__labUnits?.chapter === "${ver}:Ps.23"`);
    await js('if (__antilego.state.open) __antilego.setPanel(false)');
    const all = [];
    for (const [chap, rows] of Object.entries(marks)) {
      await js(`location.hash = "#${chap}"`); await until(`__labUnits.chapter === "${ver}:${chap}"`);
      const got = await js(`const lines = el => Math.round(el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight));
        return [...document.querySelectorAll('.unit')].map(el => { el.click(); const n = document.querySelector('.unit-note'); if (!n) return null;
          const r = [...el.getClientRects()].at(-1), v = n.previousElementSibling;
          return { t: el.textContent, v: v.dataset.v, main: lines(n.querySelector('.unit-main')), text: lines(n.querySelector('.unit-text')), gap: Math.round((v.getBoundingClientRect().bottom - r.bottom) / parseFloat(getComputedStyle(v).lineHeight)) }; })`);
      if (got.length !== rows.length || got.some(x => !x)) { bad++; console.log(`어긋남 ${chap}: 화면 ${got.length}, 데이터 ${rows.length}`); }
      all.push(...got.filter(Boolean).map(x => ({ ...x, chap })));
    }
    const long = all.filter(x => x.text > 2).sort((a, b) => b.text - a.text);
    console.log(`${name}: 표시 ${all.length}개를 눌러 봄. 첫 줄(말과 값) 한 줄 ${share(all, x => x.main === 1)}, 설명 한 줄 ${share(all, x => x.text === 1)} · 두 줄 이하 ${share(all, x => x.text <= 2)} · 가장 긴 것 ${Math.max(...all.map(x => x.text))}줄`);
    console.log(`   누른 말과 풀이 사이의 본문: 없음 ${share(all, x => x.gap === 0)} · 두 줄 이하 ${share(all, x => x.gap <= 2)} · 가장 먼 것 ${Math.max(...all.map(x => x.gap))}줄(${all.reduce((a, b) => (b.gap > a.gap ? b : a)).chap}:${all.reduce((a, b) => (b.gap > a.gap ? b : a)).v})`);
    console.log(`   세 줄이 넘는 설명: ${[...new Set(long.map(x => `${x.chap}:${x.v} ${x.t}(${x.text})`))].slice(0, 12).join(' · ') || '없음'}`);
  }
} finally { c.close(); }
if (bad) process.exitCode = 1;
