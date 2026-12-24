// 지도 무대: 브라우저 없이 도는 검사. terrain.js의 '보기' 선택 사항이 기본 동작을 바꾸지 않는지 본다.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { terrainStyle, DEFAULT_LOOK, lookOf, MAX_PITCH, TINT_STOPS, TERRAIN_BOUNDS, caspianSea } from '../../../web/terrain.js';
let count = 0;
const check = (v, message) => { assert.ok(v, message); count++; };
const colors = { sea: '#cfe3e6', land: '#f6f1e7', coast: '#a08461', river: '#7fa7c9', shadow: '#777c60',
  highlight: '#fffaf0', accent: '#b5aa8b', regionFill: ['#111', '#222', '#333'], regionLine: ['#444', '#555', '#666'] };
const layers = { land: null, lakes: null, rivers: null };
const base = JSON.stringify(terrainStyle(layers, colors));
check(base === JSON.stringify(terrainStyle(layers, colors, [], DEFAULT_LOOK)), '기본 보기는 인자를 주지 않은 스타일과 같음');
check(base === JSON.stringify(terrainStyle(layers, colors, [], {})), '빈 보기도 기본과 같음');
check(JSON.parse(base).terrain.exaggeration === 1 && MAX_PITCH === 55, '기본은 높이 1배, 최대 기울기 55°');
check(Object.isFrozen(DEFAULT_LOOK) && DEFAULT_LOOK.exaggeration === 1, '기본 보기는 바뀌지 않는 값');
for (const x of [1, 2, 3]) {
  const style = terrainStyle(layers, colors, [], { exaggeration: x });
  check(style.terrain.exaggeration === x && style.terrain.source === 'elevation', `높이 ${x}배`);
  check(JSON.stringify({ ...style, terrain: null }) === JSON.stringify({ ...JSON.parse(base), terrain: null }), `높이 ${x}배는 지형 배율만 바꿈`);
}
for (const bad of [0, 4, 2.5, -1, '많이', null, undefined, NaN]) check(lookOf({ exaggeration: bad }).exaggeration === 1, `잘못된 배율(${bad})은 1배`);
check(lookOf({ exaggeration: '3' }).exaggeration === 3, '문자열 배율 허용');
// 기본 보기는 Spike 10의 패널 지도 그대로다: 색 레이어 없음, 음영 세기 .4, 팔레트의 그림자 색.
const plain = JSON.parse(base), relief = plain.layers.find(l => l.id === 'relief');
check(plain.layers.map(l => l.id).join() === 'sea,land,relief,regions,region-lines,coast,lakes,lake-edge,rivers', '기본 보기의 레이어 순서 그대로');
check(Object.keys(plain.sources).join() === 'elevation,relief,land,lakes,rivers,regions', '기본 보기의 소스 그대로');
check(relief.paint['hillshade-exaggeration'] === .4 && relief.paint['hillshade-shadow-color'] === colors.shadow
  && relief.paint['hillshade-highlight-color'] === colors.highlight && relief.paint['hillshade-illumination-direction'] === 315, '기본 음영 값 그대로');
check(DEFAULT_LOOK.relief === 'calm' && DEFAULT_LOOK.tint === false, '기본 보기는 차분한 음영, 고도 색 없음');
// 음영 다시 맞추기와 고도 색.
const bold = terrainStyle(layers, colors, [], { relief: 'bold' }).layers.find(l => l.id === 'relief').paint;
check(bold['hillshade-exaggeration'] === .8 && bold['hillshade-shadow-color'] !== colors.shadow && bold['hillshade-illumination-anchor'] === 'map', '짙은 음영은 세기와 그림자 색만 바꿈');
const tinted = terrainStyle(layers, colors, [], { tint: true }), order = tinted.layers.map(l => l.id);
const tint = tinted.layers.find(l => l.id === 'tint'), ramp = tint.paint['color-relief-color'];
check(order.indexOf('tint') === order.indexOf('relief') - 1 && order.indexOf('tint') > order.indexOf('land'), '고도 색은 땅 위, 음영 아래');
check(tint.type === 'color-relief' && tint.source === 'tint' && tinted.sources.tint.type === 'raster-dem' && tinted.sources.tint.encoding === 'terrarium', '고도 색은 전용 DEM 소스를 씀');
check(ramp[0] === 'interpolate' && JSON.stringify(ramp[2]) === '["elevation"]', '고도 색은 높이에 따른 보간');
const stops = ramp.slice(3).filter((_, i) => i % 2 === 0), tones = ramp.slice(3).filter((_, i) => i % 2 === 1);
check(stops.every((m, i) => i === 0 || m > stops[i - 1]), '고도 눈금이 오름차순');
check(/,0\)$/.test(tones[stops.indexOf(0)]) && stops[0] <= -400 && stops.at(-1) >= 3000, '해수면(0m)은 투명하고 사해 깊이부터 높은 산까지 다룸');
check(tones.filter(t => t.startsWith('#')).every(t => /^#[0-9a-f]{6}$/.test(t)), '눈금 색 형식');
const darkRamp = terrainStyle(layers, { ...colors, dark: true }, [], { tint: true }).layers.find(l => l.id === 'tint').paint['color-relief-color'];
check(JSON.stringify(darkRamp) !== JSON.stringify(ramp) && TINT_STOPS.dark.length === TINT_STOPS.light.length, '다크 테마는 다른 색 눈금');
check(lookOf({ tint: 'yes' }).tint === false && lookOf({ relief: 'x' }).relief === 'calm', '잘못된 보기 값은 기본으로');
// 하늘과 지평선.
check(!('sky' in plain) && DEFAULT_LOOK.sky === false, '기본 보기에는 하늘이 없음');
const sky = terrainStyle(layers, colors, [], { sky: true }).sky, nightSky = terrainStyle(layers, { ...colors, dark: true }, [], { sky: true }).sky;
check(/^#[0-9a-f]{6}$/.test(sky['sky-color']) && /^#[0-9a-f]{6}$/.test(sky['fog-color']) && sky['atmosphere-blend'] === 0, '하늘은 하늘색·안개색을 정하고 대기 효과는 끔');
check(sky['sky-color'] !== nightSky['sky-color'] && sky['fog-ground-blend'] === nightSky['fog-ground-blend'], '다크 테마는 어두운 하늘');
check(JSON.stringify({ ...terrainStyle(layers, colors, [], { sky: true }), sky: undefined }) === JSON.stringify({ ...plain, sky: undefined }), '하늘은 다른 스타일을 바꾸지 않음');
// 자료 범위 밖 가리기: 무대에서만 켜고, 기본 레이어의 맨 위에 채움과 경계선 둘만 더한다.
check(DEFAULT_LOOK.mask === false && !plain.sources.outside, '기본 보기는 범위 밖을 가리지 않음');
const masked = terrainStyle(layers, colors, [], { mask: true }), added = masked.layers.slice(plain.layers.length);
check(JSON.stringify({ ...masked, layers: masked.layers.slice(0, plain.layers.length), sources: { ...masked.sources, outside: undefined } })
  === JSON.stringify({ ...plain, sources: { ...plain.sources, outside: undefined } }), '가리기는 기존 레이어와 소스를 바꾸지 않음');
check(added.map(l => l.id).join() === 'outside,outside-edge' && added[0].type === 'fill' && added[1].type === 'line', '채움과 경계선을 맨 위에 더함');
check(added.every(l => l.filter?.[2] === (l.type === 'fill' ? 'Polygon' : 'LineString')), '채움이 경계선 도형까지 면으로 칠하지 않게 거름');
const [area, edge] = masked.sources.outside.data.features.map(f => f.geometry), box = area.coordinates[1];
check(area.type === 'Polygon' && area.coordinates.length === 2 && edge.type === 'LineString', '세계 전체에서 상자 하나를 뺀 도형');
check([Math.min, Math.max].every((pick, i) => pick(...box.map(p => p[0])) === TERRAIN_BOUNDS[i * 2] && pick(...box.map(p => p[1])) === TERRAIN_BOUNDS[i * 2 + 1])
  && JSON.stringify(edge.coordinates) === JSON.stringify(box), '뚫린 자리와 경계선이 자료 범위와 같음');
const spin = ring => Math.sign(ring.slice(1).reduce((sum, p, i) => sum + (p[0] - ring[i][0]) * (p[1] + ring[i][1]), 0));
check(spin(area.coordinates[0]) === -spin(box), '바깥 고리와 뚫린 고리의 방향이 반대');
check(![colors.sea, colors.land].includes(added[0].paint['fill-color'])
  && added[0].paint['fill-color'] !== terrainStyle(layers, { ...colors, dark: true }, [], { mask: true }).layers.at(-2).paint['fill-color'], '바다색도 땅색도 아닌 중립색, 테마마다 다름');
// 카스피해: 수면이 해수면보다 낮아 고도 색이 땅으로 칠하므로 바다색으로 덮는다. 실제 육지 자료에서 물가를 떼어 낸다.
check(!plain.sources.caspian && order.indexOf('caspian') === order.indexOf('relief') + 1 && tinted.layers.find(l => l.id === 'caspian').paint['fill-color'] === colors.sea, '카스피해는 고도 색을 켤 때만 음영 위에 바다색으로');
const land = JSON.parse(readFileSync(new URL('../../../web/data/geo/land.json', import.meta.url), 'utf8'));
const sea = caspianSea(land).features[0].geometry.coordinates;
const within = ([x, y]) => sea.some(([ring]) => ring.slice(1).reduce((hit, [x2, y2], i) => { const [x1, y1] = ring[i];
  return (y1 > y) !== (y2 > y) && x < (x2 - x1) * (y - y1) / (y2 - y1) + x1 ? !hit : hit; }, false));
check(sea.every(([ring]) => ring.every(([x, y]) => x >= 46 && x <= 50 && y >= 36 && y <= 43) && String(ring[0]) === String(ring.at(-1))), '카스피해 도형은 범위의 북동쪽 모서리 안에서 닫힘');
check([[49.5, 42], [49.9, 42.9], [49.6, 39]].every(within), '카스피해의 물은 안쪽');
check([[49.85, 40.4], [48.3, 41.9], [44.8, 41.7], [35.23, 31.78], [30, 34], [50, 28], [38, 42.5]].every(p => !within(p)), '바쿠·데르벤트·예루살렘과 다른 바다는 바깥쪽');
check(caspianSea(null).features.length === 0 && caspianSea({ features: [{ geometry: null }] }).features.length === 0, '육지 자료가 없으면 덮지 않음');
console.log(`Map stage unit: ${count} PASS`);
