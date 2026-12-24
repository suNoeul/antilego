// 여정 데이터 검사 (브라우저 없이 돈다). node spikes/14-journeys/verify/lab.unit.mjs [--report]
// 장면마다: 장소 ID가 places.json 에 있는가, 근거 절이 세 역본에 있는가, 그 절(또는 바로 앞뒤 절)에
// 그 장소가 실제로 나오는가, 인용문이 개역한글 본문 그대로인가, 지도 표시가 좌표 확신도와 맞는가.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { SAMSON } from '../../../web/reading-context.js';
import { computeEvidence, classify, serialize, RAW_PATH, EVIDENCE_PATH, THRESHOLD } from '../build-evidence.mjs';
import { numbersText, buildView, mercator, unmercator, groundPoint } from '../../../web/lab/journey/map.js';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const json = path => JSON.parse(readFileSync(root + path, 'utf8'));
const report = process.argv.includes('--report');
let checks = 0;
const ok = (value, label) => { assert.ok(value, label); checks++; };
const equal = (actual, expected, label) => { assert.deepEqual(actual, expected, label); checks++; };

const DIR = 'web/data/lab/journey/';
const places = json('web/data/places.json');
const books = json('web/data/index.json').books;
const bookAt = id => books.findIndex(b => b.id === id);
const evidence = json(EVIDENCE_PATH);
const VERSIONS = ['krv', 'kjv', 'bsb'];
const chapters = new Map();
const chapter = (ver, book, ch) => {
  const key = `${ver}/${book}/${ch}`;
  if (!chapters.has(key)) chapters.set(key, json(`web/data/${ver}/books/${book}/${ch}.json`));
  return chapters.get(key);
};
const verse = (ver, book, ch, v) => chapter(ver, book, ch).verses.find(x => x.v === v);
// 근거 절과 바로 앞뒤 절(같은 장 안).
const near = (ver, book, ch, v) => [v, v - 1, v + 1].map(n => verse(ver, book, ch, n)).filter(Boolean);

const SCENE_KEYS = ['ref', 'place', 'name', 'map', 'why', 'title', 'quote', 'cut', 'note'];
const index = json(DIR + 'index.json');
equal(index.schema, 1, '목록 스키마');
ok(Array.isArray(index.journeys) && index.journeys.length >= 5, '여정 5개 이상');
equal(new Set(index.journeys.map(j => j.id)).size, index.journeys.length, '여정 ID 중복 없음');
equal(readdirSync(root + DIR).filter(f => f.endsWith('.json')).sort(),
  ['index.json', ...index.journeys.map(j => j.id + '.json')].sort(), '목록과 파일이 일치');
equal(evidence.threshold, THRESHOLD, '확신도 기준');

const summary = [];
for (const entry of index.journeys) {
  ok(/^[a-z][a-z0-9-]{0,31}$/.test(entry.id), `${entry.id}: ID 형식`);
  const j = json(DIR + entry.id + '.json');
  const tag = n => `${entry.id} #${n + 1}`;
  equal(j.schema, 1, `${entry.id}: 스키마`);
  equal([j.id, j.title, j.passage, j.spans, j.scenes.length],
    [entry.id, entry.title, entry.passage, entry.spans, entry.scenes], `${entry.id}: 목록과 여정 파일이 같은 내용`);
  ok(j.title && j.passage && j.scenes.length >= 2, `${entry.id}: 제목·범위·장면`);
  for (const [book, from, to] of j.spans) {
    const b = books[bookAt(book)];
    ok(b && from >= 1 && to >= from && to <= b.chapters, `${entry.id}: 범위 ${book} ${from}–${to}`);
  }
  const stat = { id: entry.id, title: j.title, scenes: j.scenes.length, point: 0, area: 0, none: 0, byName: [], adjacent: [], rows: [] };
  let last = [-1, 0, 0];
  j.scenes.forEach((s, n) => {
    equal(Object.keys(s).filter(k => !SCENE_KEYS.includes(k)), [], `${tag(n)}: 허용된 항목만 (새 좌표·경로 없음)`);
    const [book, ch, v] = s.ref;
    ok(j.spans.some(([b, from, to]) => b === book && ch >= from && ch <= to), `${tag(n)}: 근거 절이 여정 범위 안`);
    const order = [bookAt(book), ch, v];
    ok(order[0] > last[0] || order[0] === last[0] && (ch > last[1] || ch === last[1] && v >= last[2]), `${tag(n)}: 본문 순서대로`);
    last = order;

    // 장소
    const p = places[s.place];
    ok(p && Number.isFinite(p.lat) && Number.isFinite(p.lon), `${tag(n)}: 장소 ${s.place} 가 places.json 에 있음`);

    // 근거 절 (세 역본)
    for (const ver of VERSIONS) ok(verse(ver, book, ch, v), `${tag(n)}: ${ver} ${book} ${ch}:${v} 절이 있음`);

    // 장소 언급 — KJV·BSB 는 장소 ID 연결로, 개역한글은 연결 또는 본문 글자로 확인한다.
    for (const ver of ['kjv', 'bsb']) {
      const exact = (verse(ver, book, ch, v).mentions || []).some(m => m.p === s.place);
      const adj = near(ver, book, ch, v).some(x => (x.mentions || []).some(m => m.p === s.place));
      ok(adj, `${tag(n)}: ${ver} ${book} ${ch}:${v} (앞뒤 절 포함)에 ${p.en} 언급`);
      if (!exact) stat.adjacent.push(`${ver} ${book} ${ch}:${v} ${s.name}`);
    }
    const krv = verse('krv', book, ch, v);
    ok(krv.text.includes(s.name), `${tag(n)}: 개역한글 ${book} ${ch}:${v} 본문에 "${s.name}"`);
    const linked = (krv.mentions || []).some(m => m.p === s.place
      && (s.name.includes(krv.text.slice(m.s, m.e)) || krv.text.slice(m.s, m.e).includes(s.name)));
    if (!linked) stat.byName.push(`${book} ${ch}:${v} ${s.name}(${p.en}) — 기본 데이터 표기 "${p.ko}"`);

    // 설명: 개역한글 본문 그대로
    ok(s.title && s.title.length <= 24, `${tag(n)}: 제목 길이`);
    ok(s.quote && krv.text.includes(s.quote), `${tag(n)}: 인용문이 개역한글 ${book} ${ch}:${v} 본문 그대로`);
    ok(s.quote.includes(s.name), `${tag(n)}: 인용문에 장소 이름 "${s.name}"`);
    ok(s.quote.length <= 64, `${tag(n)}: 인용문 길이 ${s.quote.length}`);
    const at = krv.text.indexOf(s.quote);
    const cut = (at > 0 ? 1 : 0) + (at + s.quote.length < krv.text.length ? 2 : 0);
    equal(s.cut, [undefined, 'lead', 'tail', 'both'][cut], `${tag(n)}: 인용 생략 표시(cut)`);
    if ('note' in s) ok(s.note && s.note.length <= 60, `${tag(n)}: 덧붙임 길이`);

    // 지도 표시 — 좌표 확신도와 맞아야 한다
    const e = evidence.places[s.place];
    ok(e, `${tag(n)}: 좌표 근거(place-evidence.json)에 ${s.place}`);
    equal(e.lonlat, [p.lon, p.lat], `${tag(n)}: 좌표 근거가 지금 places.json 좌표의 것`);
    equal([s.map, s.why], [e.map, e.why], `${tag(n)}: 지도 표시 ${s.map} (확신도 ${e.score})`);
    equal(classify(e), e.why ? { map: e.map, why: e.why } : { map: e.map }, `${tag(n)}: 분류 규칙`);
    ok(s.map !== 'none' ? e.score >= THRESHOLD : true, `${tag(n)}: 표시하는 곳은 확신도 ${THRESHOLD} 이상`);
    stat[s.map]++;
    stat.rows.push(`${String(n + 1).padStart(2)} ${`${book} ${ch}:${v}`.padEnd(12)} ${s.map.padEnd(5)} ${String(e.score).padStart(4)}  ${s.name} — ${s.title}`);
  });
  ok(stat.point + stat.area >= 2, `${entry.id}: 지도에 올라가는 장면이 둘 이상`);
  summary.push(stat);
}

// 삼손: 기존 데모(web/reading-context.js 의 SAMSON)와 같은 장면
const samson = json(DIR + 'samson.json');
equal(samson.scenes.map(s => [s.ref[0], s.ref[1], s.ref[2], s.place, s.title]),
  SAMSON.map(s => ['Judg', s.ch, s.v, s.p, s.title]), '삼손: 기존 데모와 같은 8장면(절·장소·제목)');

// 좌표 근거 파일이 원자료와 같은가 (원자료가 있을 때만)
if (existsSync(RAW_PATH)) {
  equal(serialize(computeEvidence()), readFileSync(root + EVIDENCE_PATH, 'utf8'), '좌표 근거가 OpenBible 원자료와 일치');
} else {
  equal(Object.keys(evidence.places).sort(),
    [...new Set(index.journeys.flatMap(j => json(DIR + j.id + '.json').scenes.map(s => s.place)))].sort(), '좌표 근거가 쓰인 장소를 빠짐없이 담음');
}

// 지도에 올릴 곳과 순서 선 (web/lab/journey/map.js 의 순수 계산)
equal([numbersText([1]), numbersText([1, 8]), numbersText([2, 3]), numbersText([1, 4, 5, 6])], ['1', '1·8', '2·3', '1·4–6'], '번호 묶기');
for (const entry of index.journeys) {
  const j = json(DIR + entry.id + '.json'), view = buildView(j, places);
  const plotted = j.scenes.map((s, n) => [s, n]).filter(([s]) => s.map !== 'none');
  equal(view.stops.map(s => s.place), [...new Set(plotted.map(([s]) => s.place))], `${entry.id}: 지도 표시는 위치가 확정된 곳만, 한 곳에 하나`);
  equal(view.stops.flatMap(s => s.scenes).sort((a, b) => a - b), plotted.map(([, n]) => n), `${entry.id}: 표시의 번호가 장면 번호와 같음`);
  ok(view.legs.every(l => l.from !== l.to && j.scenes[l.at].place === view.stops[l.to].place && j.scenes[l.at].map !== 'none'), `${entry.id}: 선은 지도에 올라간 장면끼리만 이음`);
  equal(view.legs.map(l => l.at), [...view.legs.map(l => l.at)].sort((a, b) => a - b), `${entry.id}: 선의 순서가 장면 순서`);
  ok(view.stops.every(s => s.lon === places[s.place].lon && s.lat === places[s.place].lat), `${entry.id}: 좌표는 places.json 그대로`);
}

// 기울인 지형 지도에서 본 지면의 자리 (같은 파일의 순수 계산. 실제 MapLibre 와의 대조는 lab.terrain.mjs 가 한다)
const about = (a, b, label) => { assert.ok(Math.abs(a - b) < 1e-6, `${label}: ${a} ≠ ${b}`); checks++; };
const view0 = { lon: 35, lat: 32, zoom: 9, pitch: 0, bearing: 0, fov: 36.87, w: 400, h: 300 }, tilt = { ...view0, pitch: 55 };
const [backLon, backLat] = unmercator(...mercator(28.95, 41.01));
about(backLon, 28.95, '메르카토르 왕복 경도'); about(backLat, 41.01, '메르카토르 왕복 위도');
const mid = groundPoint(35, 32, tilt);
about(mid.x, 200, '지도 한가운데 x'); about(mid.y, 150, '지도 한가운데 y'); about(mid.depth, 1, '지도 한가운데 깊이');
ok(groundPoint(36, 32, view0).x > 200 && groundPoint(35, 33, view0).y < 150 && groundPoint(35, 25, view0).depth === 1, '위에서 볼 때: 동쪽은 오른쪽, 북쪽은 위, 깊이는 모두 같음');
ok(groundPoint(36, 32, { ...view0, bearing: 90 }).y < 150, '동쪽을 위로 돌리면 동쪽이 위');
ok(groundPoint(35, 33, tilt).depth > 1 && groundPoint(35, 31.8, tilt).depth < 1 && groundPoint(35, 29, tilt).depth < 0, '기울이면 북쪽은 멀고, 먼 남쪽은 카메라 뒤');

// 딸린 모듈 문법 (run.mjs 는 web/lab/*.js 만 본다)
const sub = 'web/lab/journey/';
for (const file of existsSync(root + sub) ? readdirSync(root + sub).filter(f => f.endsWith('.js')) : []) {
  const r = spawnSync(process.execPath, ['--check', sub + file], { cwd: root, encoding: 'utf8' });
  ok(r.status === 0, `문법: ${sub + file}\n${r.stderr}`);
}

for (const s of summary) {
  console.log(`${s.id.padEnd(8)} ${String(s.scenes).padStart(2)}장면 · 점 ${s.point} · 넓은 곳 ${s.area} · 표시 안 함 ${s.none}`
    + (s.byName.length ? ` · 기본 연결 어긋남 ${s.byName.length}` : ''));
  if (report) {
    for (const r of s.rows) console.log('   ' + r);
    for (const r of s.byName) console.log('   ! 개역한글 연결 어긋남: ' + r);
    for (const r of s.adjacent) console.log('   ~ 앞뒤 절에서 확인: ' + r);
  }
}
console.log(`Journey unit: ${checks} PASS (여정 ${summary.length} · 장면 ${summary.reduce((a, s) => a + s.scenes, 0)})`);
