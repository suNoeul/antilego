// 코어 검사. 외부망도 브라우저도 쓰지 않는다. 전체 검사(run.mjs)가 함께 돌린다.
//   node spikes/21-core-cli-mcp/verify/lab.unit.mjs
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderScene, clampView, BASE_VIEW } from '../../../web/map.js';
import { regionLabels } from '../../../web/region-labels.js';
import { createCore, buildScene, indexEras, eraOf, drawScene, distanceKm, directionOf, relation, InputError } from '../core.mjs';
import { SvgNode, node, serialize, trimPath, withSvgDocument } from '../svg-dom.mjs';
import { readThemes, themeOf } from '../theme.mjs';
import { findUnsettled } from '../build-unsettled.mjs';
import { MODERN, startServer } from './mcp-client.mjs';
import { parseXml, all } from './xml.mjs';

const root = new URL('../../../', import.meta.url);
const text = path => readFileSync(new URL(path, root), 'utf8'), json = path => JSON.parse(text(path));
let checks = 0;
const equal = (a, b, label) => { assert.deepEqual(a, b, label); checks++; };
const ok = (v, label) => { assert.ok(v, label); checks++; };
const rejects = (fn, pattern, label) => { assert.throws(fn, e => e instanceof InputError && pattern.test(e.message), label); checks++; };

const places = json('web/data/places.json'), index = json('web/data/index.json'), unsettled = json('spikes/21-core-cli-mcp/unsettled.json').places;
const VERSIONS = ['krv', 'kjv', 'bsb'];
const chapters = index.books.flatMap(b => Array.from({ length: b.chapters }, (_, i) => [b.id, i + 1]));
const chapterOf = (ver, book, ch) => json(`web/data/${ver}/books/${book}/${ch}.json`);

// ---------------------------------------------------------------------------
// 1. 코어가 다시 쓴 계산 ↔ web/app.js 의 실제 코드
//    app.js 는 화면에 묶여 import 할 수 없으므로, 해당 함수의 글자를 그대로 떼어 내어 돌린 결과와 맞춰 본다.
// ---------------------------------------------------------------------------
const app = text('web/app.js');
const moved = what => `web/app.js 에서 ${what} 을(를) 찾지 못했습니다. 웹이 바뀌었으면 core.mjs 의 '다시 쓴 부분'도 맞춰 주세요.`;
function functionSource(name) {
  const at = app.indexOf(`\nfunction ${name}(`);
  assert.ok(at >= 0, moved(`${name}()`));
  let depth = 0;
  for (let i = app.indexOf('{', app.indexOf(')', at)); i < app.length; i++) {
    if (app[i] === '{') depth++;
    else if (app[i] === '}' && --depth === 0) return app.slice(at + 1, i + 1);
  }
  throw new Error(moved(`${name}() 의 끝`));
}
const lineSource = pattern => { const m = pattern.exec(app); assert.ok(m, moved(String(pattern))); return m[0]; };
const bootEras = lineSource(/state\.eras = Object\.fromEntries\([\s\S]*?regionLabels\(era, state\.regionsByEra\)\]\)\);/);
const bootWeb = new Function('state', 'eras', 'chapterEras', 'regions', 'regionLabels', bootEras);
const webScene = new Function('state', `
  ${lineSource(/const NO_REGIONS = .*;/)}
  ${lineSource(/const regionsOf = .*;/)}
  ${functionSource('eraOf')}
  ${functionSource('scene')}
  return scene();`);

const erasJson = json('web/data/eras.json'), chapterEras = json('web/data/chapter_eras.json'), regionsJson = json('web/data/geo/era_regions.json');
const eraIndex = indexEras(erasJson, chapterEras, regionsJson);
const web = { places };
bootWeb(web, erasJson, chapterEras, regionsJson, regionLabels);
equal(eraIndex, { eras: web.eras, chapterEras: web.chapterEras, regions: web.regionsByEra, labels: web.labelsByEra }, '시대 자료의 색인');

let compared = 0;
for (const ver of VERSIONS) for (const [book, ch] of chapters) {
  const data = chapterOf(ver, book, ch), first = data.places[0]?.p ?? null;
  // 선택 없음(시대 영역 끔 · 켬), 첫 지명 선택, 이 장에 없는 지명 ID
  for (const [sel, eraLayer] of [[null, false], [null, true], ...(first ? [[first, false]] : []), ['no-such-place', false]]) {
    const expected = webScene({ ...web, book, ch, sel, eraLayer, data });
    const actual = buildScene({ chapter: data, places, eraIndex, place: sel, regions: eraLayer });
    assert.deepEqual(actual, expected, `${ver} ${book}.${ch} 장면 (선택 ${sel}, 영역 ${eraLayer})`);
    compared++;
  }
}
ok(compared > 12000, `장면 ${compared}가지가 웹의 scene() 과 같음`);

// 선택한 지명을 화면 안으로 옮기는 fitFocus(): 작은 화면에서만 움직이므로 작은 크기로 본다.
const layers = { land: json('web/data/geo/land.json'), lakes: json('web/data/geo/lakes.json'), rivers: json('web/data/geo/rivers.json'), bbox: json('web/data/geo/meta.json').bbox };
const webFit = new Function('state', 'clampView', 'drawMap', `
  const terrainActive = () => false, stopViewMove = () => {};
  ${lineSource(/const vw = .*;/)} ${lineSource(/const vh = .*;/)} const DEF_W = 0, DEF_H = 0;
  ${lineSource(/const FIT = .*;/)}
  ${functionSource('fitFocus')}
  drawMap(); fitFocus(); return state.view;`);
let shifted = 0;
for (const [book, ch] of [['Judg', 13], ['Josh', 10], ['Josh', 15], ['Acts', 27], ['Jonah', 1], ['Gen', 12]]) {
  const data = chapterOf('krv', book, ch);
  for (const { p } of data.places) for (const [W, H] of [[320, 191], [640, 444]]) {
    const scene = buildScene({ chapter: data, places, eraIndex, place: p });
    const state = { view: { ...BASE_VIEW }, render: null };
    const svg = new SvgNode('svg'); svg.clientWidth = W; svg.clientHeight = H;
    withSvgDocument(() => webFit(state, clampView, () => {
      state.view = clampView(state.view, state.render?.bounds);
      state.render = renderScene(svg, scene, layers, undefined, state.view);
      state.view = state.render.view;
    }));
    const { out } = drawScene(scene, layers, W, H);
    assert.deepEqual(out.view, state.view, `${book}.${ch} ${p} ${W}×${H} 의 시야`);
    if (state.view.px || state.view.py) shifted++;
    compared++;
  }
}
ok(shifted > 0, `선택한 지명을 옮긴 ${shifted}가지에서 시야가 웹과 같음`);

// ---------------------------------------------------------------------------
// 2. 책 · 장 · 지명 · 역본을 읽는 방법
// ---------------------------------------------------------------------------
const core = createCore();
for (const b of index.books) for (const [name, ch] of [[b.id + '.', 1], [b.ko + ' ', b.chapters], [b.abbr, b.chapters], [b.en.toUpperCase() + ' ', 1]])
  assert.equal(core.parsePassage(name + ch).id, `${b.id}.${ch}`, `${name}${ch}`);
ok(true, '66권을 ID · 한글 이름 · 약어 · 영문 이름으로 읽음');
for (const [input, id] of [['여호수아 10장', 'Josh.10'], ['시편 23편', 'Ps.23'], ['Psalm 23', 'Ps.23'], ['  1 samuel  3 ', '1Sam.3'], ['Josh 10', 'Josh.10'], ['삼상3', '1Sam.3']])
  equal(core.parsePassage(input).id, id, input);
for (const [input, why] of [['', /읽지 못했습니다/], ['Josh', /읽지 못했습니다/], ['10', /읽지 못했습니다/], ['Josh.10.12', /한 장만/], ['여호수아 10장 12절', /한 장만/], ['Josh 10-12', /한 장만/], ['Josh 10:12', /한 장만/],
  ['Josh.25', /25장이 없습니다. 1–24장/], ['Josh.0', /0장이 없습니다/], ['Tobit 1', /없는 책입니다.*Gen Exod/], ['요한 1', /하나로 정해지지 않습니다.*요한복음\(John\)/], [undefined, /읽지 못했습니다/]])
  rejects(() => core.parsePassage(input), why, `거절: ${input}`);
rejects(() => core.listPlaces('Josh.10', { version: 'esv' }), /온라인 전용/, 'ESV 는 다루지 않음');
rejects(() => core.listPlaces('Josh.10', { version: 'niv' }), /없는 역본.*krv, kjv, bsb/, '없는 역본');
equal(core.render('Judg.13', { place: '소라' }).place, 'a08174b', '한글 이름으로 지명 고르기');
equal(core.render('Judg.13', { place: 'zorah' }).place, 'a08174b', '영문 이름으로 지명 고르기');
rejects(() => core.render('Judg.13', { place: 'aede336' }), /사사기 13장에 나오지 않는 지명.*a08174b 소라/, '다른 장의 지명은 고를 수 없음');
rejects(() => core.render('Judg.13', { theme: 'sepia' }), /light 또는 dark/, '없는 테마');
for (const size of [{ width: 100 }, { height: 9999 }, { width: 640.5 }, { width: '640' }]) rejects(() => core.render('Judg.13', size), /사이의 정수/, JSON.stringify(size));
const empty = chapters.find(([b, c]) => !chapterOf('krv', b, c).places.length);
rejects(() => core.render(empty.join('.')), /표시할 지명이 없습니다/, '지명이 없는 장은 그리지 않음');
equal(core.listPlaces(empty.join('.')).places, [], '지명이 없는 장의 목록');
ok(/지도에 표시할 지명이 없습니다/.test(core.describe(empty.join('.')).text), '지명이 없는 장의 설명');

// ---------------------------------------------------------------------------
// 3. 지명 목록
// ---------------------------------------------------------------------------
const judg = core.listPlaces('Judg.13');
equal(judg.places.map(p => [p.id, p.ko, p.en, p.lat, p.lon, p.count, p.verses]), [
  ['a08174b', '소라', 'Zorah', places.a08174b.lat, places.a08174b.lon, 2, [2, 25]],
  ['a355b6e', '에스다올', 'Eshtaol', places.a355b6e.lat, places.a355b6e.lon, 1, [25]],
  ['ab3fd96', '마하네단', 'Mahaneh-dan 1', places.ab3fd96.lat, places.ab3fd96.lon, 1, [25]]].sort((a, b) =>
  judg.places.findIndex(p => p.id === a[0]) - judg.places.findIndex(p => p.id === b[0])), '사사기 13장의 지명');
equal([core.listPlaces('Josh.10').notes, core.listPlaces('Gen.2').notes.map(n => n.split('.')[0]), core.listPlaces('Gen.10').notes.length],
  [[], ['이 장에는 위치를 확정하기 어려운 지명이 있습니다', '좌표를 적지 않은 지명: 에덴 (Eden 1)'], 1], '좌표를 쓸 때 조심할 점');
for (const [ver, own, others] of [['krv', '개역한글판', /King James|Berean/], ['kjv', 'King James', /개역한글|Berean/], ['bsb', 'Berean', /개역한글|King James/]]) {
  const lines = core.listPlaces('Judg.13', { version: ver }).attribution.join('\n');
  ok(lines.includes(own) && !others.test(lines), `${ver} 본문의 출처만 적음`);
  ok(/OpenBible\.info Bible Geocoding.*CC BY 4\.0.*https:\/\/www\.openbible\.info\/geo\/.*creativecommons\.org\/licenses\/by\/4\.0\/.*변경:/.test(lines), 'CC BY 조건: 저작자 · 출처 · 라이선스 주소 · 변경');
  ok(/STEPBible TIPNR \(Tyndale House, Cambridge, CC BY 4\.0\)/.test(lines) && !/Natural Earth/.test(lines), '지형을 쓰지 않는 글에는 지형 출처를 적지 않음');
  ok(core.render('Judg.13', { version: ver }).attribution.join('\n').startsWith(lines.split('\n')[0]) && core.render('Judg.13', { version: ver }).attribution.some(a => a.startsWith('Natural Earth')), '지도에는 지형 출처까지');
}

// ---------------------------------------------------------------------------
// 4. 색 — web/styles.css 의 값
// ---------------------------------------------------------------------------
const css = text('web/styles.css'), themes = readThemes(css);
const cssBlocks = { light: /:root\s*\{([\s\S]*?)\}/.exec(css)[1], dark: /\[data-theme=["']?dark["']?\]\s*\{([\s\S]*?)\}/.exec(css)[1] };
for (const theme of ['light', 'dark']) for (const name of ['--sea', '--land', '--coast', '--river', '--dot', '--dot-dim', '--label', '--label-dim', '--panel-bg']) {
  const own = new RegExp(`${name}:\\s*([^;]+);`).exec(cssBlocks[theme]);
  if (own && !own[1].includes('var(')) equal(themeOf(themes, theme).color(name), own[1].trim(), `${theme} ${name}`);
}

// ---------------------------------------------------------------------------
// 5. SVG — 모든 장을 그려 본다
// ---------------------------------------------------------------------------
const odd = parseXml(serialize(node('text', { a: `"<&>'\n` }, `<b> & 'c' \u0000가`)));
equal([odd.attrs.a, odd.text], [`"<&>'\n`, `<b> & 'c' 가`], '특수 글자를 XML 로 내보내기');
for (const bad of ['<a>', '<a></b>', '<a b=1/>', '<a b="1" b="2"/>', '<a>&</a>', '<a>&nbsp;</a>', '<a/><b/>', '<a b="<"/>']) assert.throws(() => parseXml(bad), /XML/, `검사용 해석기가 거절: ${bad}`);
const number = n => Number(n);
function inspect(r, label) {
  const svg = parseXml(r.svg);
  assert.equal(svg.tag, 'svg', label);
  assert.equal(svg.attrs.xmlns, 'http://www.w3.org/2000/svg', label);
  assert.deepEqual([svg.attrs.width, svg.attrs.height, svg.attrs.viewBox], [String(r.width), String(r.height), `0 0 ${r.width} ${r.height}`], label);
  assert.ok(!/var\(|rgba?\(|NaN|undefined|Infinity|url\(|href|<script|vector-effect/.test(r.svg), `${label}: 풀리지 않은 값이나 바깥 자료`);
  const dots = all(svg, n => n.tag === 'circle' && n.attrs['data-place']);
  assert.deepEqual(dots.map(d => d.attrs['data-place']), r.places.map(p => p.id), `${label}: 그린 점`);
  const names = all(svg, n => n.tag === 'text' && n.attrs['font-size'] !== '10' && !n.attrs.class).map(n => n.text);
  assert.deepEqual(names, r.places.filter(p => p.labeled).map(p => p.ko), `${label}: 적은 이름`);
  for (const p of r.places) {                         // 그린 자리를 표시 범위로 되돌리면 자료의 좌표가 나온다
    const { west, east, north, south } = r.range;
    const lon = west + p.x / r.width * (east - west), lat = north - p.y / r.map_height * (north - south);
    assert.ok(Math.abs(lon - places[p.id].lon) <= .06 * (east - west) / r.width + 1e-9 && Math.abs(lat - places[p.id].lat) <= .06 * (north - south) / r.map_height + 1e-9, `${label}: ${p.ko} 의 자리`);
  }
  const strip = all(svg, n => n.tag === 'text' && n.attrs['font-size'] === '10' && number(n.attrs.y) > r.map_height).map(n => n.text).join(' ').replace(/\u00a0/g, ' ');
  assert.ok(['OpenBible.info Bible Geocoding', 'STEPBible TIPNR', 'CC BY 4.0', 'Natural Earth'].every(s => strip.includes(s)), `${label}: 그림 안의 출처`);
  const metadata = svg.children.find(n => n.tag === 'metadata').text;
  assert.ok(metadata.includes('https://creativecommons.org/licenses/by/4.0/') && r.attribution.every(a => metadata.includes(a)), `${label}: 출처 전문`);
  return { svg, dots };
}
const [west, south, east, north] = layers.bbox, tooFar = [];
let drawn = 0, points = 0, labeled = 0, biggest = 0;
for (const [book, ch] of chapters) {
  const ids = chapterOf('krv', book, ch).places.map(x => x.p).filter(p => places[p] && !unsettled[p]);
  if (!ids.length) continue;
  const label = `${book}.${ch}`;
  let r;
  try { r = core.render(label, { theme: ch % 2 ? 'light' : 'dark' }); }
  catch (e) {                                         // 웹에서도 첫 화면에 점이 하나도 없는 장
    assert.ok(e instanceof InputError && /너무 멀어 지도로 그리지 못합니다/.test(e.message), `${label}: ${e.stack}`);
    assert.ok(ids.every(id => places[id].lon < west || places[id].lon > east || places[id].lat < south || places[id].lat > north), `${label}: 모두 지형 자료 밖`);
    tooFar.push(label);
    continue;
  }
  inspect(r, label);
  assert.deepEqual(r.places.map(p => p.id).sort(), [...new Set(ids)].sort(), `${label}: 장의 지명이 모두 그려짐`);
  drawn++; points += r.places.length; labeled += r.places.filter(p => p.labeled).length; biggest = Math.max(biggest, r.svg.length);
}
ok(drawn > 800, `개역한글 ${drawn}장: 올바른 XML, 점 ${points}개, 이름 ${labeled}개`);
// 출처가 '위치를 모름' · '지명이 아님'으로 본 곳은 그리지 않고, 좌표도 거리도 말하지 않는다.
ok(Object.keys(unsettled).every(id => places[id]) && unsettled.af3daeb === 'unknown location' && places.af3daeb.ko === '에덴', '위치를 모르는 곳의 목록');
const raw = new URL('data/raw/openbible/ancient.jsonl', root);
if (existsSync(raw)) equal(unsettled, findUnsettled(readFileSync(raw, 'utf8'), places), '목록이 원본과 같음');
const eden = core.render('Ezek.28'), tyre = core.describe('Ezek.28').text;
ok(!/>에덴</.test(eden.svg) && !eden.places.some(p => p.id === 'af3daeb') && eden.notes.some(n => /그리지 않은 지명: 에덴 \(Eden 1\)/.test(n)), '에덴을 그리지 않고 까닭을 적음');
ok(/지도에 그리지 않은 지명[^\n]*\n- 에덴 \(Eden 1\): 13절/.test(tyre) && !/에덴[^\n]*(?:km|북위|기준)/.test(tyre), '에덴의 방향 · 거리를 말하지 않음');
equal(core.listPlaces('Ezek.28').places.filter(p => p.id === 'af3daeb').map(p => [p.lat, p.lon, p.unsettled]), [[null, null, 'unknown location']], '에덴의 좌표를 내지 않음');
rejects(() => core.render('Ezek.28', { place: '에덴' }), /위치를 모르거나/, '에덴을 고를 수 없음');
rejects(() => core.render('Joel.2', { place: 'af3daeb' }), /위치를 모르거나/, 'ID 로도 마찬가지');
ok(tooFar.length < 10, `지형 자료에서 너무 먼 장은 빈 지도 대신 까닭을 말함: ${tooFar.join(' ')}`);
rejects(() => core.render('Job.2', { place: core.listPlaces('Job.2').places[0].id }), /너무 멀어/, '선택해도 마찬가지');
for (const [ref, options] of [['Josh.10', {}], ['Acts.27', { theme: 'dark' }], ['Judg.13', { place: 'a08174b' }], ['Gen.12', { regions: true }],
  ['Josh.15', { version: 'bsb', width: 1600, height: 1200 }], ['Judg.13', { width: 320, height: 240, version: 'kjv' }], ['Jonah.1', { width: 3840, height: 2160 }]]) {
  const r = core.render(ref, options), { svg, dots } = inspect(r, `${ref} ${JSON.stringify(options)}`);
  checks++;
  const look = themeOf(themes, options.theme || 'light');
  equal(svg.children.find(n => n.tag === 'rect').attrs.fill, look.color('--sea'), '바다색');
  if (options.place) equal([dots[0].attrs['data-place'], dots[0].attrs.fill, dots[1].attrs.fill], ['a08174b', look.color('--dot'), look.color('--dot-dim')], '선택한 지명만 강조');
  equal(all(svg, n => n.attrs.class === 'region-blob').length > 0 && r.svg.includes('>대략<'), !!options.regions, "시대 영역은 켤 때만, '대략' 표시와 함께");
}
// 자료 밖은 비운다. 자료 안에만 있는 장에는 아무것도 덧그리지 않는다.
equal([core.render('Acts.27').svg.includes('no-data'), core.render('Josh.10').svg.includes('no-data')], [true, false], '지형 자료 밖을 비움');
// 크기를 줄여도 점과 이름은 그대로다.
const full = core.render('Acts.27'), slim = core.render('Acts.27', { maxChars: 32000 });
ok(full.svg.length > 90000 && slim.svg.length <= 32000 && slim.tolerance > 0, `글자 수 제한 ${full.svg.length} → ${slim.svg.length}`);
equal(slim.places, full.places, '윤곽만 줄고 점과 이름은 그대로');
const isle = 'M5.1 5.1L5.3 5.1L5.3 5.3Z', ring = 'M0.3 0.4L10.6 0.2L20.4 10.7L0.3 10.2Z', size = { W: 100, H: 100, filled: true };
equal([trimPath(ring, size), trimPath(ring, { ...size, grid: 1 })], ['M.3 .4l10.3-.2 9.8 10.5-20.1-.5z', 'M0 0l11 0 9 11-20-1z'], '윤곽을 짧게 적기');
ok(trimPath(isle, { ...size, tolerance: .5, grid: 1 }).startsWith('M5 5l'), '한 점으로 줄어든 섬도 사라지지 않음');
const bare = core.render('Josh.10', { credit: false });
ok(bare.map_height === 480 && !bare.svg.includes('font-size="10"') && bare.svg.includes('<metadata>'), '출처 줄을 빼도 metadata 에는 남음');

// ---------------------------------------------------------------------------
// 6. 글 설명 — 방향 · 직선거리만, 경로와 시간은 말하지 않는다
// ---------------------------------------------------------------------------
const at = (lat, lon) => ({ lat, lon });
ok(Math.abs(distanceKm(at(0, 0), at(1, 0)) - 111.195) < .001 && Math.abs(distanceKm(at(60, 0), at(60, 1)) - 55.597) < .01, '위도 1도 · 북위 60도의 경도 1도');
equal([[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]].map(([y, x]) => directionOf(at(0, 0), at(y, x))),
  ['북쪽', '북동쪽', '동쪽', '남동쪽', '남쪽', '남서쪽', '서쪽', '북서쪽'], '여덟 방위');
equal([relation(at(31, 35), at(31, 35)).text, relation(at(31, 35), at(31.005, 35)).text, relation(at(31, 35), at(31.1, 35)).text, relation(at(31, 35), at(33, 35)).text, relation(at(31, 35), at(41, 35)).text],
  ['대표 좌표가 같음', '1km 안쪽', '북쪽 약 11km', '북쪽 약 220km', '북쪽 약 1,110km'], '거리 표기');
const zorah = core.describe('Judg.13').text;
ok(/에스다올 \(Eshtaol\): 북쪽 약 3km/.test(zorah) && /기준: 소라 \(이 장에 가장 많이 나오는 지명, 2회\)/.test(zorah), '소라에서 본 에스다올');
let described = 0;
for (const [book, ch] of chapters) {
  const { text: t } = core.describe(`${book}.${ch}`), listed = core.listPlaces(`${book}.${ch}`).places;
  assert.ok(!/undefined|NaN|null|시간이? 걸리|걸어서|하룻길|걸음|행군|\d+\s*(?:시간|분)/.test(t), `${book}.${ch}: 이동 시간이나 빈 값`);
  for (const p of listed) assert.ok(t.includes(`- ${p.ko} (${p.en}): `), `${book}.${ch}: ${p.ko} 가 빠짐`);
  if (listed.filter(p => !p.unsettled).length > 1 && !(book === 'Gen' && ch <= 11)) assert.ok(t.includes('실제 이동 경로나 걸린 시간이 아닙니다'), `${book}.${ch}: 직선거리라는 안내`);
  if (book === 'Gen' && ch <= 11) assert.ok(!/약 [\d,]+km|기준:/.test(t), `${book}.${ch}: 위치를 확정하기 어려운 시기에는 방향 · 거리를 말하지 않음`);
  described++;
}
equal(described, chapters.length, '모든 장의 설명');
equal(eraOf(eraIndex, 'Gen', 11)?.id, 'primeval', '창세기 1–11장의 판정은 웹의 자료를 따름');

// ---------------------------------------------------------------------------
// 7. CLI
// ---------------------------------------------------------------------------
const dir = new URL('spikes/21-core-cli-mcp/', root);
// 저장소를 읽는 것만 허락하고 돌린다. 쓰기 · 다른 프로그램 실행(그리고 Node 25부터는 네트워크)을 시도하면 실패한다.
const readOnly = process.allowedNodeEnvironmentFlags.has('--permission') ? ['--permission', `--allow-fs-read=${fileURLToPath(root)}`] : [];
const cli = (args, flags = readOnly) => {
  const r = spawnSync(process.execPath, [...flags, fileURLToPath(new URL('cli.mjs', dir)), ...args], { encoding: 'utf8', cwd: tmpdir() });
  return { code: r.status, out: r.stdout, err: r.stderr };
};
for (const [args, options] of [[['render', 'Josh.10'], {}], [['render', 'Acts.27', '--theme', 'dark'], { theme: 'dark' }],
  [['render', 'Judg.13', '--place', 'a08174b'], { place: 'a08174b' }],
  [['render', '여호수아', '15장', '--ver', 'bsb', '--size', '1600x1200', '--regions'], { version: 'bsb', width: 1600, height: 1200, regions: true }]]) {
  const r = cli(args), map = core.render(args.slice(1).filter((a, i, l) => !a.startsWith('--') && !(l[i - 1] ?? '').startsWith('--')).join(' '), options);
  equal([r.code, r.out], [0, map.svg], args.join(' '));
  ok(map.notes.every(n => r.err.includes(n)), '안내는 표준 오류로');
}
equal(JSON.parse(cli(['places', 'Josh.10', '--json']).out), core.listPlaces('Josh.10'), 'places --json');
ok(/^여호수아 10장 \(개역한글\) — 지명 20곳\n[^]*aede336  기브온 \(Gibeon\)  31\.\d{4}, 35\.\d{4}  1, 2, 4, 5, 6, 10, 12, 41절\n[^]*CC BY 4\.0/.test(cli(['places', 'Josh.10']).out), 'places');
equal(cli(['describe', 'Judg.13', '--place', '에스다올']).out, core.describe('Judg.13', { place: 'a355b6e' }).text, 'describe');
ok(['render', 'places', 'describe'].every(c => cli(['--help']).out.includes(c)) && cli([]).code === 0, '쓰는 법');
for (const [args, why] of [[['render'], /책과 장/], [['draw', 'Josh.10'], /없는 명령/], [['render', 'Josh.99'], /99장이 없습니다/], [['render', 'Josh.10', '--size', 'big'], /폭x높이/],
  [['render', 'Josh.10', '--colour'], /옵션을 읽지 못했습니다/], [['places', 'Josh.10', '--theme', 'dark'], /쓰지 않는 옵션/], [['render', 'Josh.10', '-o', 'map.png'], /\.svg/],
  [['render', 'Josh.10', '--ver', 'esv'], /온라인 전용/], [['toString', 'Josh.10'], /없는 명령/]]) {
  const r = cli(args);
  ok(r.code === 2 && r.out === '' && why.test(r.err) && !/\n\s+at /.test(r.err), `거절: ${args.join(' ')}`);
}
const tmp = mkdtempSync(join(tmpdir(), 'antilego-cli-'));
try {
  const file = join(tmp, 'map.svg'), saved = cli(['render', 'Judg.13', '-o', file], []);
  equal([saved.code, saved.out, readFileSync(file, 'utf8')], [0, '', core.render('Judg.13').svg], '파일로 저장');
  const failed = cli(['render', 'Judg.13', '-o', join(tmp, 'no', 'map.svg')], []);
  ok(failed.code === 1 && /저장하지 못했습니다/.test(failed.err), '쓸 수 없는 자리');
} finally { rmSync(tmp, { recursive: true, force: true }); }

// ---------------------------------------------------------------------------
// 8. MCP 서버 — 실제 프로세스와 주고받는 왕복 시험
// ---------------------------------------------------------------------------
const NAMES = ['render_passage_map', 'list_places', 'describe_scene'], INLINE = { maxChars: 24000 };
const failure = r => [r.error?.code, 'result' in r];
// 세 도구를 불러 코어의 결과와 맞춰 본다. 새 규격과 옛 규격에서 똑같이 돌린다.
async function roundTrip(call, era, { outputSchema }) {
  for (const [args, options] of [[{ passage: 'Josh.10' }, {}], [{ passage: 'Acts.27', theme: 'dark' }, { theme: 'dark' }],
    [{ passage: '사사기 13장', place: 'a08174b', width: 640, height: 360, version: null }, { place: 'a08174b', height: 360 }]]) {
    const { result } = await call('render_passage_map', args), map = core.render(args.passage, { ...options, ...INLINE });
    equal([result.content.map(c => c.type), result.content[1].text, 'isError' in result], [['text', 'text'], map.svg, false], `${era} render ${args.passage}`);
    ok(parseXml(result.content[1].text).tag === 'svg' && result.content[0].text.startsWith(`${map.title} 지도`) && map.notes.every(n => result.content[0].text.includes(n)), `${era} 그림의 설명`);
  }
  const about = async passage => (await call('render_passage_map', { passage })).result.content[0].text;
  const [acts, ezek] = ['Acts.27', 'Ezek.28'].map(p => core.listPlaces(p).places.length);
  ok((await about('Acts.27')).includes(`이 장의 지명 ${acts}곳을 모두 그렸습니다: `), `${era} 모두 그렸을 때`);
  ok(new RegExp(`이 장의 지명 ${ezek}곳 가운데 ${ezek - 1}곳을 그렸습니다: [^\\n]*\\n그리지 않은 지명: 에덴`).test(await about('Ezek.28')), `${era} 빠진 지명을 밝힘`);
  const { result: list } = await call('list_places', { passage: 'Ezek.28', version: 'kjv' });
  equal(list.structuredContent, core.listPlaces('Ezek.28', { version: 'kjv' }), `${era} list_places`);
  equal(JSON.parse(list.content[0].text), list.structuredContent, `${era} 구조화된 결과와 같은 글`);
  equal(Object.keys(list.structuredContent), outputSchema.required, `${era} 결과의 모양이 outputSchema 와 같음`);
  const { result: said } = await call('describe_scene', { passage: 'Josh.10', place: 'aede336' });
  equal(said.content, [{ type: 'text', text: core.describe('Josh.10', { place: 'aede336' }).text }], `${era} describe_scene`);
  // 모델이 읽고 고칠 수 있는 오류는 규격 오류가 아니라 도구의 답으로 돌려준다.
  for (const [name, args, why] of [['render_passage_map', { passage: 'Josh.99' }, /99장이 없습니다/], ['render_passage_map', {}, /필요한 인자가 없습니다: passage/],
    ['render_passage_map', { passage: 'Josh.10', size: 3 }, /모르는 인자입니다: size/], ['render_passage_map', { passage: 'Josh.10', width: '640' }, /integer/],
    ['render_passage_map', { passage: 'Josh.10', place: '에덴' }, /나오지 않는 지명/], ['list_places', { passage: 'Josh.10', version: 'esv' }, /온라인 전용/],
    ['describe_scene', { passage: 'Josh 10:12' }, /한 장만/], ['describe_scene', { passage: 'Josh\u2028.99' }, /99장이 없습니다/]]) {
    const { result } = await call(name, args);
    ok(result.isError === true && result.content.length === 1 && why.test(result.content[0].text), `${era} ${name} ${JSON.stringify(args)}`);
  }
}

// 새 규격(2026-07-28): 준비 과정 없이 요청마다 판을 적는다.
{
  const s = startServer({ flags: readOnly });
  const { result: found } = await s.modern('server/discover');
  equal([found.resultType, found.supportedVersions, found.capabilities, found.cacheScope, found.ttlMs > 0, found._meta['io.modelcontextprotocol/serverInfo'].name],
    ['complete', [MODERN], { tools: {} }, 'public', true, 'antilego'], 'server/discover');
  const { result: listed } = await s.modern('tools/list');
  equal([listed.resultType, listed.tools.map(t => t.name), listed.cacheScope, listed.ttlMs > 0], ['complete', NAMES, 'public', true], 'tools/list');
  for (const t of listed.tools) {
    ok(t.inputSchema.type === 'object' && t.inputSchema.required.includes('passage') && t.inputSchema.additionalProperties === false && t.annotations.readOnlyHint === true && !('run' in t), `${t.name} 의 정의`);
    ok(t.description.length < 1024 && Object.keys(t.inputSchema.properties).every(k => /^[a-z]+$/.test(k)), `${t.name} 의 설명과 인자 이름`);
  }
  ok(found.instructions.length < 2048 && /이동 경로/.test(found.instructions) && /출처/.test(found.instructions), '서버의 안내');
  await roundTrip(async (name, args) => {
    const r = await s.modern('tools/call', { name, arguments: args });
    assert.ok(r.result.resultType === 'complete' && r.result._meta['io.modelcontextprotocol/serverInfo'], '새 규격의 결과 모양');
    return r;
  }, '새 규격', listed.tools[1]);
  equal(failure(await s.modern('tools/call', { name: 'draw_route', arguments: {} })), [-32602, false], '없는 도구');
  equal(failure(await s.modern('tools/call', { name: 'list_places', arguments: ['Josh.10'] })), [-32602, false], '모양이 틀린 인자');
  equal(failure(await s.modern('tools/list', { cursor: 'x' })), [-32602, false], '낸 적 없는 cursor');
  for (const method of ['resources/list', 'ping', 'toString', 'subscriptions/listen']) equal(failure(await s.modern(method)), [-32601, false], `없는 메서드 ${method}`);
  const old = await s.modern('tools/list', {}, '1900-01-01');
  equal([old.error.code, old.error.data], [-32022, { supported: [MODERN], requested: '1900-01-01' }], '모르는 판');
  equal(failure(await s.request('tools/list')), [-32602, false], '판을 적지 않은 요청');
  equal(failure(await s.request('tools/list', { _meta: { 'io.modelcontextprotocol/protocolVersion': MODERN } })), [-32602, false], '클라이언트의 능력을 적지 않은 요청');
  equal(await s.close(), { code: 0, stderr: '', rest: [], partial: '' }, '입력이 닫히면 조용히 끝남');
}
// 옛 규격: initialize 로 시작한다.
for (const [asked, agreed] of [['2025-11-25', '2025-11-25'], ['2025-06-18', '2025-06-18'], ['2024-11-05', '2025-11-25']]) {
  const s = startServer({ flags: readOnly });
  equal((await s.request('ping')).result, {}, 'initialize 앞의 ping');
  const { result } = await s.request('initialize', { protocolVersion: asked, capabilities: {}, clientInfo: { name: 'check', version: '1' } });
  equal([result.protocolVersion, result.capabilities, result.serverInfo.name, 'resultType' in result], [agreed, { tools: {} }, 'antilego', false], `initialize ${asked}`);
  s.write('{"jsonrpc":"2.0","method":"notifications/initialized"}\n');                    // 알림에는 답하지 않는다: 다음 답은 tools/list 의 것
  const { result: listed } = await s.request('tools/list');
  equal([Object.keys(listed), listed.tools.map(t => t.name)], [['tools'], NAMES], '옛 규격의 tools/list');
  if (asked === '2025-11-25') await roundTrip((name, args) => s.request('tools/call', { name, arguments: args }), '옛 규격', listed.tools[1]);
  equal(failure(await s.request('resources/list')), [-32601, false], '옛 규격의 없는 메서드');
  equal((await s.modern('tools/list')).result.resultType, 'complete', '같은 프로세스에서 새 규격도 받음');
  equal((await s.close()).code, 0, '끝내기');
}
// 줄 단위 주고받기: 잘못된 줄에도 멈추지 않고, 조각난 입력을 이어 붙인다.
{
  const s = startServer({ flags: readOnly }), ping = id => JSON.stringify({ jsonrpc: '2.0', id, method: 'ping' });
  s.write('{oops\n'); const broken = await s.next();
  equal([broken.error.code, 'id' in broken], [-32700, false], 'JSON 이 아님');
  for (const [line, code] of [[`[${ping(1)}]`, -32600], ['{"jsonrpc":"2.0","id":null,"method":"ping"}', -32600], ['{"id":1,"method":"ping"}', -32600], ['7', -32600], ['{"jsonrpc":"2.0","id":1}', -32600], ['{"jsonrpc":"2.0","id":1,"method":"ping","params":[]}', -32602]]) {
    s.write(line + '\n'); equal((await s.next()).error.code, code, line);
  }
  s.write(`\n\r\n{"jsonrpc":"2.0","id":9,"result":{}}\n{"jsonrpc":"2.0","method":"notifications/cancelled","params":{"requestId":9}}\n${ping('가')}\r\n${ping('나')}\n`);
  equal([(await s.next()).id, (await s.next()).id], ['가', '나'], '빈 줄 · 응답 · 알림에는 답하지 않고, 한 번에 온 두 요청에 차례로 답함');
  const bytes = Buffer.from(ping('다라') + '\n'), cut = bytes.indexOf(Buffer.from('라')) + 1;
  s.write(bytes.subarray(0, cut)); await new Promise(r => setTimeout(r, 30)); s.write(bytes.subarray(cut));
  equal((await s.next()).id, '다라', '글자 가운데서 끊긴 입력');
  s.write(ping('끝'));                                                                    // 줄바꿈 없이 입력이 닫힘
  equal(await s.close(), { code: 0, stderr: '', rest: [{ jsonrpc: '2.0', id: '끝', result: {} }], partial: '' }, '남은 줄까지 답하고 끝남');
}
// --save-dir: 켰을 때만 파일을 쓴다. 이미 있는 다른 파일은 덮어쓰지 않는다.
const saveDir = mkdtempSync(join(tmpdir(), 'antilego-mcp-'));
try {
  const s = startServer({ args: ['--save-dir', saveDir] });
  const call = async args => (await s.modern('tools/call', { name: 'render_passage_map', arguments: args })).result;
  equal((await s.modern('tools/list')).result.tools.map(t => t.annotations.readOnlyHint), [false, true, true], '저장하는 도구는 읽기 전용이 아니라고 밝힘');
  const first = await call({ passage: 'Judg.13', place: '소라' }), file = join(saveDir, 'Judg.13-krv-a08174b-light-640x480.svg');
  equal([first.content[1].type, first.content[1].mimeType, fileURLToPath(first.content[1].uri), first.content[0].text.includes(file)], ['resource_link', 'image/svg+xml', file, true], '파일의 자리');
  equal(readFileSync(file, 'utf8'), core.render('Judg.13', { place: 'a08174b' }).svg, '저장한 그림은 줄이지 않음');
  await call({ passage: 'Judg.13', place: 'a08174b' });
  equal(readdirSync(saveDir).length, 1, '같은 그림은 다시 만들지 않음');
  writeFileSync(file, '손으로 고친 그림');
  await call({ passage: 'Judg.13', place: 'a08174b' });
  equal([readFileSync(file, 'utf8'), readdirSync(saveDir).length], ['손으로 고친 그림', 2], '고친 파일은 덮어쓰지 않음');
  rmSync(saveDir, { recursive: true });
  const lost = await call({ passage: 'Josh.10' });
  ok(lost.isError && /저장하지 못했습니다/.test(lost.content[0].text), '폴더가 사라졌을 때');
  equal((await s.close()).code, 0, '끝내기');
} finally { rmSync(saveDir, { recursive: true, force: true }); }
const refused = startServer({ args: ['--save-dir', join(saveDir, 'none')] }), why = await refused.close();
ok(why.code === 2 && /폴더가 없습니다/.test(why.stderr) && why.rest.length === 0, '없는 폴더로는 시작하지 않음');

// ---------------------------------------------------------------------------
// 9. 바깥 자료를 쓰지 않는다
// ---------------------------------------------------------------------------
for (const file of readdirSync(dir).filter(f => f.endsWith('.mjs'))) {
  const src = readFileSync(new URL(file, dir), 'utf8');
  for (const [, from] of src.matchAll(/\b(?:from|import)\s*\(?\s*['"]([^'"]+)['"]/g)) assert.ok(/^(?:node:(?:fs|path|url|util|string_decoder|crypto)|\.{1,2}\/)/.test(from), `${file}: ${from}`);
  assert.ok(!/\bfetch\s*\(|WebSocket|XMLHttpRequest/.test(src), `${file}: 네트워크`);
  checks++;
}
console.log(`Core · 장면 ${compared}가지 대조 · 지도 ${drawn}장(가장 큰 SVG ${biggest.toLocaleString('en-US')}자) · 설명 ${described}장: ${checks} PASS`);
