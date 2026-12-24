// 지도 무대: 브라우저 없이 도는 검사. terrain.js의 '보기' 선택 사항이 기본 동작을 바꾸지 않는지 본다.
import assert from 'node:assert/strict';
import { terrainStyle, DEFAULT_LOOK, lookOf, MAX_PITCH } from '../../../web/terrain.js';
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
console.log(`Map stage unit: ${count} PASS`);
