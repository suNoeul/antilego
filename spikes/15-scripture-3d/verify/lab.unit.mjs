// Spike 15 — 본문 치수 모형의 데이터와 계산 검사. 브라우저 없이 돈다.
//   node spikes/15-scripture-3d/verify/lab.unit.mjs
// 확인하는 것:
//   1) 모든 항목에 근거 절이 있고, 그 절의 개역한글 본문에 적어 둔 구절과 수치 표현이 실제로 있다.
//   2) 데이터의 수치가 본문의 한글 수 표현을 읽은 값과 같다.
//   3) 지시 본문(출 25–31)과 제작 본문(출 35–39)의 수치가 일치한다.
//   4) 그린 형상의 크기가 본문 치수와 같고, 본문이 정한 배치 관계를 어기지 않는다.
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const web = join(root, 'web');
const core = await import(join(web, 'lab/model3d/core.js'));
const text = await import(join(web, 'lab/model3d/text.js'));

let count = 0;
const failures = [];
const check = (ok, label) => { count++; if (!ok) { failures.push(label); console.log(`FAIL | ${label}`); } };
const near = (a, b) => Math.abs(a - b) < 1e-9;
const json = path => JSON.parse(readFileSync(join(web, path), 'utf8'));

// --- 문법: 실험 기능의 딸린 모듈은 run.mjs가 보지 않으므로 여기서 확인한다 ---
for (const file of readdirSync(join(web, 'lab/model3d')).filter(f => f.endsWith('.js'))) {
  const r = spawnSync(process.execPath, ['--check', join(web, 'lab/model3d', file)], { encoding: 'utf8' });
  check(r.status === 0, `문법: web/lab/model3d/${file} ${r.stderr || ''}`);
}

// --- 수 읽기 ---
for (const [src, want] of [['이', 2], ['십', 10], ['십 오', 15], ['이십 팔', 28], ['삼십', 30], ['오십', 50], ['백', 100],
  ['일백 사십 사', 144], ['삼백', 300], ['일만 이천', 12000], ['스물', 20], ['스무', 20], ['마흔', 40], ['사십', 40],
  ['열', 10], ['열 한', 11], ['십 일', 11], ['열 여섯', 16], ['여섯', 6], ['여덟', 8], ['둘', 2], ['셋', 3], ['넷', 4], ['네', 4], ['다섯', 5]]) {
  check(core.parseKoNumber(src) === want, `수 읽기: "${src}" → ${want} (얻은 값 ${core.parseKoNumber(src)})`);
}
for (const bad of ['', '널판이 이십', '규빗', '2', '이 규빗']) check(Number.isNaN(core.parseKoNumber(bad)), `수가 아닌 글 "${bad}"는 읽지 않음`);
for (const [src, want] of [['이 규빗 반', 2.5], ['일 규빗 반', 1.5], ['이 규빗', 2], ['일 규빗', 1], ['한 규빗', 1], ['십 규빗', 10],
  ['이십 팔 규빗', 28], ['삼십 규빗', 30], ['백 규빗', 100], ['삼백 규빗', 300], ['여섯 규빗 한 뼘', 6.5], ['네 규빗 한 뼘', 4.5], ['반 규빗', 0.5]]) {
  check(core.parseCubits(src) === want, `규빗 읽기: "${src}" → ${want} (얻은 값 ${core.parseCubits(src)})`);
}
for (const bad of ['이 규빗 반쯤', '규빗', '이 세겔', '']) check(Number.isNaN(core.parseCubits(bad)), `규빗 표현이 아닌 글 "${bad}"는 읽지 않음`);
for (const [src, want] of [['열 폭', 10], ['열 한폭', 11], ['십 일폭', 11], ['삼층', 3], ['스물', 20]]) {
  check(core.parseCount(src) === want, `개수 읽기: "${src}" → ${want}`);
}

// --- 환산: 하나로 정하지 않고 약 45cm와 약 52cm 사이의 범위로 ---
check(core.CUBIT_CM.length === 2 && core.CUBIT_CM[0] === 45 && core.CUBIT_CM[1] === 52, '규빗 환산은 약 45cm와 약 52cm 두 값');
for (const [cubits, want] of [[1, '약 45–52cm'], [1.5, '약 68–78cm'], [2, '약 0.9–1.0m'], [2.5, '약 1.1–1.3m'], [3, '약 1.4–1.6m'],
  [5, '약 2.3–2.6m'], [10, '약 4.5–5.2m'], [20, '약 9.0–10.4m'], [28, '약 12.6–14.6m'], [50, '약 23–26m'], [100, '약 45–52m'],
  [300, '약 135–156m'], [6.5, '약 2.9–3.4m'], [4.5, '약 2.0–2.3m']]) {
  check(core.fmtRange(cubits) === want, `환산: ${cubits}규빗 → ${want} (얻은 값 ${core.fmtRange(cubits)})`);
}
check(core.fmtCubits(2.5) === '2.5규빗' && core.fmtCubits(100) === '100규빗', '규빗 표기');

// --- 시점과 고르기 ---
{
  const cam = { target: [3, 1, -2], az: 0.5, el: 0.6, span: 40 };
  const p = [10, 2, 5], [sx, sy] = core.project(cam, p, 800, 600);
  const ray = core.rayAt(cam, sx, sy, 800, 600);
  // 시선 위에서 p와 가장 가까운 점이 p 자신이어야 한다.
  const d = [p[0] - ray.origin[0], p[1] - ray.origin[1], p[2] - ray.origin[2]];
  const t = d[0] * ray.dir[0] + d[1] * ray.dir[1] + d[2] * ray.dir[2];
  const miss = Math.hypot(d[0] - ray.dir[0] * t, d[1] - ray.dir[1] * t, d[2] - ray.dir[2] * t);
  check(miss < 1e-9, '화면에 비친 점으로 쏜 시선은 그 점을 지난다');
  const b = core.basis(0.5, 0.6);
  const dotv = (a, c) => a[0] * c[0] + a[1] * c[1] + a[2] * c[2];
  check(near(dotv(b.r, b.u), 0) && near(dotv(b.r, b.b), 0) && near(dotv(b.u, b.b), 0) && near(dotv(b.r, b.r), 1) && near(dotv(b.u, b.u), 1), '시점의 세 축은 서로 수직인 단위 벡터');
  const south = core.basis(0, 0.5);
  check(near(south.r[0], 1) && south.u[1] > 0 && south.b[2] > 0, '기본 방향: 남쪽에서 보면 동쪽이 오른쪽');
  const box = { min: [-50, 0, -25], max: [50, 10, 25] };
  const fit = core.fitCamera(cam, box, 4 / 3);
  let inside = true;
  for (const x of [-50, 50]) for (const y of [0, 10]) for (const z of [-25, 25]) {
    const [px, py] = core.project(fit, [x, y, z], 800, 600);
    if (px < -1e-6 || px > 800 + 1e-6 || py < -1e-6 || py > 600 + 1e-6) inside = false;
  }
  check(inside, '맞춘 시점은 상자의 모든 모퉁이를 화면 안에 담는다');
  check(core.hitBox({ origin: [0, 5, 0], dir: [0, -1, 0] }, [-1, 0, -1], [1, 1, 1]) === 4, '시선과 상자의 만남');
  check(core.hitBox({ origin: [3, 5, 0], dir: [0, -1, 0] }, [-1, 0, -1], [1, 1, 1]) === null, '비껴간 시선');
  const wall = { id: 'wall', shape: 'plane', at: [0, 0, 5], size: [10, 10, 0] };
  const chest = { id: 'chest', shape: 'box', at: [0, 0, 0], size: [2, 2, 2] };
  const floor = { id: 'floor', shape: 'plane', parts: [{ at: [0, 0, 0], size: [40, 0, 40], ground: true }] };
  const through = { origin: [0, 1, 20], dir: [0, 0, -1] };
  check(core.pick([wall, chest, floor], through) === 'chest', '벽 너머의 기물을 누르면 벽이 아니라 기물이 골라진다');
  check(core.pick([wall, floor], through) === 'wall', '기물이 없으면 면이 골라진다');
  check(core.pick([floor], { origin: [5, 5, 5], dir: [0, -1, 0] }) === 'floor', '아무것도 없으면 바닥이 골라진다');
  check(core.pick([chest], { origin: [30, 1, 20], dir: [0, 0, -1] }) === null, '빈 곳은 아무것도 고르지 않는다');
}

// --- 모형 데이터 ---
const bible = json('data/index.json');
const chapterCount = id => bible.books.find(b => b.id === id)?.chapters || 0;
const verseCache = new Map();
function verse(ref) {
  const r = text.parseRef(ref);
  if (!r) return null;
  const key = `${r.book}/${r.ch}`;
  if (!verseCache.has(key)) {
    const path = join(web, `data/krv/books/${r.book}/${r.ch}.json`);
    verseCache.set(key, existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : null);
  }
  return verseCache.get(key)?.verses.find(v => v.v === r.v)?.text ?? null;
}
const roleOf = (model, ref) => {
  const r = text.parseRef(ref);
  return (model.roles || []).find(x => r && x.book === r.book && r.ch >= x.from && r.ch <= x.to)?.id || null;
};
const AXIS = { x: 0, y: 1, z: 2 };

const index = json('data/lab/model3d/index.json');
check(index.text === 'krv', '본문 표시는 개역한글 기준');
check(Array.isArray(index.models) && index.models.length >= 1, '모형 목록이 있다');
const stats = { items: 0, said: 0, dims: 0, counts: 0, paired: 0, unpaired: [], anchors: 0, noShape: [] };

for (const entry of index.models) {
  const tag = `[${entry.id}]`;
  check(/^[a-z][a-z0-9-]*$/.test(entry.id) && existsSync(join(web, 'data/lab/model3d', entry.file)), `${tag} 모형 파일이 있다`);
  for (const key of entry.chapters) {
    const [book, ch] = key.split('.');
    check(+ch >= 1 && +ch <= chapterCount(book), `${tag} 진입 장 ${key}은 실제로 있는 장`);
  }
  const model = json(`data/lab/model3d/${entry.file}`);
  check(model.id === entry.id && model.title === entry.title, `${tag} 목록과 파일의 이름이 같다`);
  check(model.unit === 'cubit', `${tag} 단위는 규빗`);
  check(!/"(color|colour|fill|texture|material)"\s*:/.test(JSON.stringify(model)), `${tag} 색·재질을 데이터에 넣지 않는다`);
  const ids = new Set();
  for (const item of model.items) { check(!ids.has(item.id), `${tag} 항목 이름표 중복 없음: ${item.id}`); ids.add(item.id); }
  check(!model.items.some(it => /그룹|천사|케루빔|하나님|여호와|예수/.test(`${it.id} ${it.name}`)), `${tag} 하나님·그룹·천사를 항목으로 만들지 않는다`);

  const usedChapters = new Set();
  for (const item of model.items) {
    stats.items++;
    const it = `${tag} ${item.name}(${item.id})`;
    const all = text.saidOf(item);
    check(all.length > 0, `${it}: 근거 절이 있다`);
    check(typeof item.name === 'string' && item.name.length > 0, `${it}: 이름이 있다`);

    // 1) 근거 구절과 수치 표현이 개역한글 본문에 실제로 있다
    for (const { kind, index: i, said } of all) {
      stats.said++;
      const where = `${it} ${said.ref} "${said.phrase}"`;
      const body = verse(said.ref);
      check(body !== null, `${where}: 절이 있다`);
      if (body === null) continue;
      usedChapters.add(said.ref.split('.').slice(0, 2).join('.'));
      const at = text.locate(body, said);
      check(at !== null, `${where}: 본문에 꼭 한 번 나온다`);
      if (!at) continue;
      if (kind === 'ref' || kind === 'place') continue;
      const num = said.num;
      check(typeof num === 'string' && body.slice(at.ns, at.ne) === num, `${where}: 수치 표현 "${num}"이 그 구절 안에 있다`);
      // 2) 데이터의 수치 = 본문의 한글 수 표현
      if (kind === 'dim') {
        const dim = item.dims[i];
        check(core.parseCubits(num) === dim.cubits, `${where}: "${num}" = ${dim.cubits}규빗 (읽은 값 ${core.parseCubits(num)})`);
        // 표현이 잘려 있지 않다: 뒤에 "반"이나 "한 뼘"이 이어지는데 빼먹으면 수치가 달라진다.
        check(!/^\s*(반|\S+\s*뼘)/.test(body.slice(at.ne)), `${where}: 수치 표현 뒤에 "반"·"뼘"이 남아 있지 않다`);
      } else {
        const cnt = item.counts[i];
        check(core.parseCount(num) === cnt.n, `${where}: "${num}" = ${cnt.n} (읽은 값 ${core.parseCount(num)})`);
      }
    }

    // 3) 지시 본문과 제작 본문의 수치가 일치한다
    if (model.paired) {
      const groups = [...(item.dims || []).map(d => ({ of: `${d.key} ${d.cubits}규빗`, d, value: d.cubits, read: core.parseCubits })),
        ...(item.counts || []).map(c => ({ of: `${c.key} ${c.n}`, d: c, value: c.n, read: core.parseCount }))];
      for (const g of groups) {
        const byRole = Object.fromEntries(model.paired.map(role => [role, (g.d.said || []).filter(s => roleOf(model, s.ref) === role)]));
        const both = model.paired.every(role => byRole[role].length > 0);
        if (g.d.pair === false) {
          check(typeof g.d.pairNote === 'string' && g.d.pairNote.length > 10 && !both, `${it} ${g.of}: 짝이 없는 까닭을 적어 두었다`);
          stats.unpaired.push(`${item.name} ${g.of}`);
          continue;
        }
        check(both, `${it} ${g.of}: ${model.paired.join('·')} 본문 양쪽에 근거가 있다`);
        const values = new Set(model.paired.flatMap(role => byRole[role].map(s => g.read(s.num))));
        check(values.size === 1 && values.has(g.value), `${it} ${g.of}: ${model.paired.join('과 ')}의 수치가 일치한다 (${[...values].join(', ')})`);
        stats.paired++;
      }
    }

    // 4) 형상의 크기 = 본문 치수
    const parts = core.partsOf(item);
    if (item.shape === 'none') { check(typeof item.noShape === 'string' && !parts.length, `${it}: 그리지 않는 까닭을 적어 두었다`); stats.noShape.push(item.name); }
    if (item.shape === 'marker') {
      check(typeof item.noDims === 'string' && item.noDims.includes('본문에 치수 없음') && !(item.dims || []).length, `${it}: 치수 없는 항목은 "본문에 치수 없음" 표지로만 둔다`);
      stats.noShape.push(item.name);
    }
    if (['box', 'plane', 'pole'].includes(item.shape) && !item.members) {
      check((item.dims || []).length > 0 || item.parent, `${it}: 형상을 만든 항목은 규빗 치수가 본문에 있다`);
    }
    const box = core.dimBox(model, item);
    for (const dim of item.dims || []) {
      stats.dims++;
      if (dim.variant) continue;
      check(dim.axis in AXIS, `${it} ${dim.key}: 어느 축의 치수인지 적어 두었다`);
      if (!box || !(dim.axis in AXIS)) { check(false, `${it} ${dim.key}: 치수를 잴 형상이 있다`); continue; }
      const got = box.max[AXIS[dim.axis]] - box.min[AXIS[dim.axis]];
      check(near(got, dim.cubits), `${it} ${dim.key}: 그린 크기 ${got} = 본문 ${dim.cubits}규빗`);
    }
    for (const cnt of item.counts || []) {
      stats.counts++;
      if (cnt.shown) check(parts.length === cnt.n, `${it} ${cnt.key}: 그린 개수 ${parts.length} = 본문 ${cnt.n}`);
    }
    if (item.derived) {
      const d = item.derived, whole = core.boundsOf(core.allParts(model, item).filter(p => !p.ground));
      const length = whole.max[AXIS[d.axis]] - whole.min[AXIS[d.axis]];
      const calc = d.sum ? d.sum.reduce((a, b) => a + b, 0) : d.count * d.each;
      check(near(calc, d.cubits) && near(length, d.cubits), `${it}: 계산한 값 ${calc} = 적어 둔 ${d.cubits} = 그린 길이 ${length}`);
      check(d.text.includes('계산'), `${it}: 계산한 값은 계산이라고 밝힌다`);
    }
    if (Array.isArray(item.members)) for (const id of item.members) check(ids.has(id), `${it}: 묶음의 항목 ${id}가 있다`);
    if (item.parent) check(ids.has(item.parent), `${it}: 상위 항목 ${item.parent}가 있다`);
    if (item.personAt) check(item.personAt.length === 2 && item.personAt.every(Number.isFinite), `${it}: 비교용 사람의 자리`);
    if (item.place?.assumed) check(/가정|가리지 않았습니다/.test(item.place.assumed), `${it}: 가정한 배치는 가정이라고 밝힌다`);
  }
  check(Array.isArray(model.assumptions) && model.assumptions.length > 0, `${tag} 모형의 가정을 적어 두었다`);

  // 진입 장마다 그 장을 근거로 삼는 항목이 있다
  for (const key of entry.chapters) check(usedChapters.has(key), `${tag} 진입 장 ${key}을 근거로 삼는 항목이 있다`);

  // 본문에서 누를 자리: 구간이 실제 낱말과 같고, 한 절 안에서 서로 겹치지 않는다
  for (const key of entry.chapters) {
    const [book, ch] = key.split('.');
    const anchors = text.anchorsFor(model, book, +ch);
    const byVerse = new Map();
    for (const a of anchors) {
      const body = verse(`${book}.${ch}.${a.v}`), range = text.markRange(body, a);
      check(range !== null, `${tag} ${key}:${a.v} "${a.said.phrase}": 표시할 자리를 찾았다`);
      if (!range) continue;
      const word = body.slice(range.s, range.e);
      check(word === (typeof a.said.mark === 'string' ? a.said.mark : a.dim >= 0 ? a.said.num : a.said.phrase), `${tag} ${key}:${a.v}: 표시 구간의 글자 "${word}"`);
      check(ids.has(a.item), `${tag} ${key}:${a.v}: 표시가 가리키는 항목 ${a.item}`);
      (byVerse.get(a.v) || byVerse.set(a.v, []).get(a.v)).push(range);
      stats.anchors++;
    }
    for (const [v, ranges] of byVerse) {
      ranges.sort((a, b) => a.s - b.s);
      check(ranges.every((r, i) => i === 0 || ranges[i - 1].e <= r.s), `${tag} ${key}:${v}: 표시 구간이 서로 겹치지 않는다`);
    }
  }
}

// --- 성막: 본문이 정한 관계를 그린 배치가 어기지 않는다 ---
{
  const model = json('data/lab/model3d/tabernacle.json');
  const get = id => model.items.find(it => it.id === id);
  const box = id => core.boundsOf(core.allParts(model, get(id)).filter(p => !p.ground));
  const cx = id => (box(id).min[0] + box(id).max[0]) / 2, cz = id => (box(id).min[2] + box(id).max[2]) / 2;
  const dimOf = (id, key) => get(id).dims.find(d => d.key === key).cubits;

  // 출 27:9–18: 뜰의 네 변
  const court = box('court');
  check(near(court.max[0] - court.min[0], 100) && near(court.max[2] - court.min[2], 50) && near(court.max[1], 5), '뜰은 장 100, 광 50, 포장의 고 5규빗(27:18)');
  check(dimOf('court', '장') === dimOf('court-south', '광') && dimOf('court', '장') === dimOf('court-north', '광'), '뜰의 장 = 남편·북편 포장의 광(27:9, 11, 18)');
  check(dimOf('court', '광') === dimOf('court-west', '광') && dimOf('court', '광') === dimOf('court-east', '광'), '뜰의 광 = 서편·동편의 광(27:12, 13, 18)');
  check(2 * dimOf('court-east-sides', '광') + dimOf('court-gate', '장') === dimOf('court-east', '광'), '동편: 문 이편 15 + 문의 장 20 + 문 저편 15 = 50(27:13–16)');
  check(near(cz('court-south'), 25) && near(cz('court-north'), -25) && near(cx('court-west'), -50) && near(cx('court-gate'), 50), '남편·북편·서편·동편이 제 방위에 있다');
  const gate = box('court-gate'), flank = box('court-east-sides');
  check(near(gate.min[2], -10) && near(gate.max[2], 10) && near(flank.min[2], -25) && near(flank.max[2], 25) && near(cx('court-east-sides'), 50), '뜰 문은 동편의 가운데, 양편에 15규빗씩(27:14–16)');
  const sides = core.partsOf(get('court-east-sides'));
  check(sides.length === 2 && near(Math.abs(sides[0].at[2]), 17.5) && near(sides[0].at[2], -sides[1].at[2]), '문 양편의 포장은 문을 사이에 두고 마주 있다');
  for (const id of ['court-south', 'court-north', 'court-west', 'court-east-sides', 'court-gate']) {
    check(get(id).dims.find(d => d.axis === 'y').cubits === 5, `${get(id).name}: 고 5규빗`);
  }

  // 출 26:15–25: 널판
  const board = core.dimBox(model, get('boards'));
  check(near(board.max[1] - board.min[1], 10) && near(board.max[0] - board.min[0], 1.5), '널판 하나는 장 10, 광 1.5규빗(26:16)');
  for (const id of ['boards-south', 'boards-north', 'boards-west']) {
    for (const p of core.partsOf(get(id))) {
      const [sx, sy, sz] = p.size;
      if (!(near(sy, 10) && near(Math.max(sx, sz), 1.5) && near(Math.min(sx, sz), 0))) { check(false, `${id}: 널판 크기가 10 × 1.5이고 두께가 없다`); break; }
    }
  }
  check(core.partsOf(get('boards-south')).length === 20 && core.partsOf(get('boards-north')).length === 20 && core.partsOf(get('boards-west')).length === 6, '널판은 남편 스물, 북편 스물, 서편 여섯(26:18–22)');
  check(get('boards-corner').shape === 'none', '모퉁이 널판 둘은 놓이는 방식이 정해지지 않아 그리지 않는다');
  check(near(cz('boards-south'), 5) && near(cz('boards-north'), -5) && cz('boards-south') > cz('boards-north'), '남편 널판이 남쪽, 북편 널판이 북쪽');
  check(near(cx('boards-west'), box('boards-south').min[0]) && cx('boards-west') < cx('boards-south'), '서편 널판은 성막 뒤(서쪽 끝)에 있다(26:22)');
  const tent = core.boundsOf(['boards-south', 'boards-north', 'boards-west'].flatMap(id => core.partsOf(get(id))));
  check(tent.min[0] >= court.min[0] && tent.max[0] <= court.max[0] && tent.min[2] >= court.min[2] && tent.max[2] <= court.max[2], '성막은 뜰 안에 있다(40:33)');

  // 출 26:31–35; 30:6; 40장: 기물의 자리
  const veilX = get('veil').at[0], doorX = get('door').at[0];
  check(veilX < doorX && near(doorX, tent.max[0]), '성막 문은 동쪽 끝, 장은 그 안쪽(26:22, 33)');
  check(box('ark').max[0] < veilX && box('ark').min[0] > tent.min[0], '증거궤는 장 안에 있다(26:33)');
  const ark = box('ark'), seat = box('mercy-seat');
  check(near(seat.min[1], ark.max[1]) && near(seat.max[1], ark.max[1]) && near(seat.min[0], ark.min[0]) && near(seat.max[0], ark.max[0]) && near(seat.min[2], ark.min[2]) && near(seat.max[2], ark.max[2]), '속죄소는 증거궤 위에 꼭 맞게 놓인다(25:21)');
  check(get('mercy-seat').dims.every(d => d.cubits === get('ark').dims.find(a => a.key === d.key).cubits), '속죄소의 장·광 = 증거궤의 장·광(25:10, 17)');
  for (const id of ['table', 'lampstand', 'incense-altar']) {
    const b = id === 'lampstand' ? { min: get(id).at, max: get(id).at } : box(id);
    check(b.min[0] > veilX && b.max[0] < doorX && b.min[2] > -5 && b.max[2] < 5, `${get(id).name}: 장 바깥, 성막 안에 있다`);
  }
  check(cz('table') < 0 && get('lampstand').at[2] > 0, '상은 북편, 등대는 남편(26:35)');
  check(near(cx('table'), get('lampstand').at[0]), '상과 등대는 마주 본다(26:35)');
  check(near(cz('incense-altar'), cz('ark')) && cx('incense-altar') > veilX && cx('incense-altar') - veilX < cx('table') - veilX, '분향할 단은 증거궤 앞, 장 바로 밖에 있다(30:6)');
  check(box('altar').min[0] > doorX && box('altar').max[0] < court.max[0], '번제단은 성막 문 앞, 뜰 안에 있다(40:6)');
  check(get('laver').at[0] > doorX && get('laver').at[0] < box('altar').min[0], '물두멍은 회막과 단 사이에 있다(30:18)');
  check(['lampstand', 'laver', 'veil', 'door'].every(id => get(id).shape === 'marker'), '등대·물두멍·장·문장은 치수가 없어 표지로만 둔다');
  for (const id of ['curtains', 'goat-curtains']) {
    check(get(id).view === 'alone', `${get(id).name}: 덮인 모양을 지어내지 않고 펼친 크기로 따로 보인다`);
    const parts = core.partsOf(get(id)), whole = core.boundsOf(parts);
    check(near(whole.max[0] - whole.min[0], 4 * parts.length) && near(whole.max[1] - whole.min[1], 0), `${get(id).name}: 폭마다 4규빗씩 나란히, 두께 없음`);
  }
  check(get('curtains').seamAfter === 5 && get('goat-curtains').seamAfter === 5, '앙장은 다섯 폭에서 이어진다(26:3, 9)');
  // 고르기: 궤의 윗면을 누르면 그 위에 얹힌 속죄소가, 옆면을 누르면 궤가 골라진다
  const scene = core.sceneItems(model, null);
  check(core.pick(scene, { origin: [-25, 10, 0], dir: [0, -1, 0] }) === 'mercy-seat', '궤의 윗면을 누르면 속죄소가 골라진다');
  check(core.pick(scene, { origin: [-25, 0.75, 3], dir: [0, 0, -1] }) === 'ark', '궤의 옆면을 누르면 궤가 골라진다');
  check(core.pick(scene, { origin: [-25, 0.75, 40], dir: [0, 0, -1] }) === 'ark', '포장과 널판 너머로도 궤가 골라진다');
  check(core.pick(scene, { origin: [40, 30, 20], dir: [0, -1, 0] }) === 'court', '뜰의 빈 바닥을 누르면 뜰이 골라진다');
  check(core.pick(scene, { origin: [10, 2, 40], dir: [0, 0, -1] }) === 'court-south', '기물이 없는 쪽의 포장을 누르면 그 포장이 골라진다');
  check(!scene.some(it => it.view === 'alone') && core.sceneItems(model, 'curtains').length === 1, '앙장은 따로 볼 때만 장면에 나온다');
  // 사람은 성막 안에 세우지 않는다
  for (const item of model.items) {
    if (!item.personAt || item.view === 'alone') continue;
    const [x, z] = item.personAt;
    check(!(x > tent.min[0] && x < tent.max[0] && z > -5 && z < 5), `${item.name}: 비교용 사람을 성막 안에 세우지 않는다`);
  }
}

console.log(`Scripture 3D unit: ${count - failures.length}/${count} PASS`
  + ` (항목 ${stats.items}, 근거 ${stats.said}, 치수 ${stats.dims}, 개수 ${stats.counts}, 지시·제작 일치 ${stats.paired}, 본문 표시 ${stats.anchors})`);
if (stats.unpaired.length) console.log(`  지시·제작 짝이 없는 수치(까닭을 적어 둠): ${stats.unpaired.join(' / ')}`);
if (stats.noShape.length) console.log(`  형상을 만들지 않은 항목: ${stats.noShape.join(', ')}`);
if (failures.length) process.exitCode = 1;
