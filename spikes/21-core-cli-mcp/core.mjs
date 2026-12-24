// Antilego 코어 — 책과 장을 받아 그 장의 지명 지도(SVG)와 글 설명을 낸다.
// 화면(DOM)도 네트워크도 쓰지 않고, 저장소의 web/data 와 web/styles.css 만 읽는다.
//
// 지도 계산은 웹의 것을 그대로 가져다 쓴다. 복사하지 않는다.
//   web/map.js             renderScene(그리기 전부) · clampView · GEO_BBOX
//   web/region-labels.js   regionLabels(나라·지역 배경 이름)
//   web/nav.js             isValidRef(있는 장인지)
//   web/reading-context.js placeVerses(지명이 나오는 절)
// web/app.js 안에만 있어 가져올 수 없는 계산은 아래 "다시 쓴 부분"에 모았다.
// verify/lab.unit.mjs 가 app.js 의 실제 코드와 결과를 대조하므로, 웹이 바뀌면 검사가 알려 준다.
import { readFileSync } from 'node:fs';
import { renderScene, clampView, BASE_VIEW, GEO_BBOX } from '../../web/map.js';
import { regionLabels } from '../../web/region-labels.js';
import { isValidRef } from '../../web/nav.js';
import { placeVerses } from '../../web/reading-context.js';
import { SvgNode, SVG_NS, node, withSvgDocument, serialize, trimPaths } from './svg-dom.mjs';
import { readThemes, themeOf, parseColor, THEMES } from './theme.mjs';

// 받은 값이 잘못됐을 때. 메시지에 고치는 방법을 담는다(CLI 는 그대로 보여 주고, MCP 는 도구 오류로 돌려준다).
export class InputError extends Error {}

export const DEFAULT_SIZE = { width: 640, height: 480 };
export const SIZE_LIMIT = { width: [320, 3840], height: [240, 2160] };
export { THEMES };

// ---------------------------------------------------------------------------
// 다시 쓴 부분 — web/app.js 에 있지만 state·document 에 묶여 가져올 수 없는 계산
// ---------------------------------------------------------------------------

// boot(): 시대 자료를 찾기 쉬운 모양으로 바꾼다.
export function indexEras(erasJson, chapterEras, regionsJson) {
  const eras = Object.fromEntries(erasJson.eras.map(e => [e.id, e])), regions = {};
  for (const f of regionsJson.features) (regions[f.properties.era] ||= []).push(f);
  const labels = Object.fromEntries(erasJson.eras.map(e => [e.id, regionLabels(e, regions)]));
  return { eras, chapterEras, regions, labels };
}

// eraOf(): 장 범위(ranges)가 책의 기본값(default)을 이긴다.
export function eraOf(index, book, ch) {
  const rec = index.chapterEras[book];
  if (!rec) return null;
  const hit = (rec.ranges || []).find(([a, b]) => ch >= a && ch <= b);
  return index.eras[hit ? hit[2] : rec.default] || null;
}

// scene(): renderScene 이 받는 장면. 좌표 자료(places.json)에 있는 지명만 들어간다.
export function buildScene({ chapter, places, eraIndex, place = null, regions = false }) {
  const era = eraOf(eraIndex, chapter.book, chapter.chapter);
  return {
    focus: place && places[place] ? [place] : [],
    others: chapter.places.map(x => x.p).filter(p => places[p] && p !== place),
    places,
    regions: (regions && eraIndex.regions[era?.id]) || [],
    contextLabels: (!era?.undated && eraIndex.labels[era?.id]) || [],
  };
}

// drawMap() + fitFocus(): 선택한 지명의 점과 이름이 가장자리에 걸리면 배율은 두고 최소한만 옮긴다.
const FIT = 24;
export function drawScene(scene, layers, W, H) {
  const root = new SvgNode('svg');
  root.clientWidth = W; root.clientHeight = H;
  root.setAttribute('xmlns', SVG_NS);
  return withSvgDocument(() => {
    let out = renderScene(root, scene, layers, undefined, BASE_VIEW);
    for (let i = 0; i < 3 && out.focusBox; i++) {
      const [x0, y0, x1, y1] = out.focusBox, { px, py, z } = out.view;
      const dx = x0 < FIT ? FIT - x0 : x1 > W - FIT ? W - FIT - x1 : 0;
      const dy = y0 < FIT ? FIT - y0 : y1 > H - FIT ? H - FIT - y1 : 0;
      const next = clampView({ z, px: px + dx, py: py + dy }, out.bounds);
      if (Math.abs(next.px - px) < .5 && Math.abs(next.py - py) < .5) break;
      out = renderScene(root, scene, layers, undefined, next);
    }
    return { root, out };
  });
}

// ---------------------------------------------------------------------------
// 독립 파일로 만들기 — 색·글꼴·출처
// ---------------------------------------------------------------------------

// 웹은 'system-ui, sans-serif' 만 쓴다. 그림 도구는 이 이름을 모르므로 한글 글꼴 이름을 뒤에 더한다.
const SANS = "system-ui, -apple-system, 'Apple SD Gothic Neo', 'Malgun Gothic', 'Noto Sans KR', sans-serif";

function paint(n, theme) {
  if (n.getAttribute('class') === 'context-label')          // 웹에서 CSS 로 모양을 받는 유일한 지도 요소
    for (const [k, v] of Object.entries(theme.contextLabel)) n.setAttribute(k, v);
  // 웹은 SVG 를 늘리지 않으므로 이 속성의 효과가 없다. 파일은 키워 쓰므로 선도 글자와 함께 커져야 한다.
  n.removeAttribute('vector-effect');
  for (const [k, v] of [...n.attrs]) {
    const value = theme.value(v);
    const c = k === 'fill' || k === 'stroke' ? parseColor(value) : null;
    n.setAttribute(k, c ? c.color : value);
    if (c && c.opacity < 1) n.setAttribute(k + '-opacity', +c.opacity.toFixed(3));
  }
  if (n.getAttribute('font-family') === 'system-ui, sans-serif') n.removeAttribute('font-family');   // 맨 바깥 요소의 SANS 를 물려받는다
  for (const c of n.children) paint(c, theme);
}

// 글자 폭 어림값. 한글은 map.js 의 이름 상자와 같은 0.92em 으로 본다.
const textWidth = (s, size) => [...s].reduce((w, c) => w + (c > '\u2e80' ? .92 : .56) * size, 0);
const CREDIT = { size: 10, line: 13, x: 8, top: 5, bottom: 5 };

// 조각을 ' · ' 로 이어 폭에 맞게 줄을 나눈다. 한 조각이 폭보다 길면 낱말에서 나눈다.
function wrapPieces(pieces, width) {
  const lines = [];
  let cur = '';
  const fits = s => textWidth(s, CREDIT.size) <= width;
  for (const piece of pieces) {
    const joined = cur ? cur + ' · ' + piece : piece;
    if (fits(joined)) { cur = joined; continue; }
    if (cur) { lines.push(cur); cur = ''; }
    for (const word of piece.split(' ')) {
      const next = cur ? cur + ' ' + word : word;
      if (cur && !fits(next)) { lines.push(cur); cur = word; } else cur = next;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

// 시대 영역을 켰을 때만 붙는 '대략' 배지. 웹에서는 지도 위에 얹은 HTML 이다(.era-badge).
function eraBadge(theme) {
  const color = name => parseColor(theme.color(name)).color;
  const g = node('g', { class: 'era-badge', opacity: .9 });
  g.append(node('rect', { x: 6.5, y: 6.5, width: 33, height: 17, rx: 8.5, fill: color('--panel-bg'), stroke: color('--line') }),
    node('text', { x: 23, y: 18.5, 'text-anchor': 'middle', 'font-size': 10, fill: color('--label-dim') }, '대략'));
  return g;
}

// 지형 자료는 정해진 네모(layers.bbox) 안에만 있다. 그 밖을 그대로 두면 땅도 바다색이 되고 자료의 끝이
// 해안선처럼 그어진다. 파일은 따로 돌아다니므로 그 자리를 비우고 점선으로 끝을 표시한다. 점과 이름은 그 위에 남는다.
function leaveUnknownBlank(root, box, W, H, theme) {
  const n = v => +v.toFixed(2), clamp = (v, hi) => n(Math.max(0, Math.min(hi, v)));
  const x0 = clamp(box.x0 + 1, W), y0 = clamp(box.y0 + 1, H), x1 = clamp(box.x1 - 1, W), y1 = clamp(box.y1 - 1, H);
  const hole = x1 > x0 && y1 > y0 ? `M${x0} ${y0}V${y1}H${x1}V${y0}Z` : '';
  const at = root.children.findIndex(c => c.tag !== 'rect' && c.tag !== 'path');
  root.children.splice(at < 0 ? root.children.length : at, 0,
    node('path', { class: 'no-data', d: `M0 0H${W}V${H}H0Z${hole}`, fill: parseColor(theme.color('--panel-bg')).color, 'fill-rule': 'evenodd' }),
    node('rect', { class: 'no-data', x: n(box.x0 + 1), y: n(box.y0 + 1), width: n(box.x1 - box.x0 - 2), height: n(box.y1 - box.y0 - 2),
      fill: 'none', stroke: parseColor(theme.color('--coast')).color, 'stroke-width': .8, 'stroke-dasharray': '1 4' }));
}

// ---------------------------------------------------------------------------
// 방향과 직선거리 — 대표 좌표 두 점만으로 계산한다. 길이나 이동 시간은 다루지 않는다.
// ---------------------------------------------------------------------------

const RAD = Math.PI / 180, EARTH_KM = 6371.0088;
export function distanceKm(a, b) {
  const dLat = (b.lat - a.lat) * RAD, dLon = (b.lon - a.lon) * RAD;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * RAD) * Math.cos(b.lat * RAD) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}
const COMPASS = ['북쪽', '북동쪽', '동쪽', '남동쪽', '남쪽', '남서쪽', '서쪽', '북서쪽'];
// 여덟 방위. 지도에서 보이는 방향과 같도록 항정선 방위를 쓴다(대권 방위는 먼 곳에서 지도와 어긋난다).
export function directionOf(a, b) {
  const merc = lat => Math.log(Math.tan(Math.PI / 4 + lat * RAD / 2));
  const deg = Math.atan2((b.lon - a.lon) * RAD, merc(b.lat) - merc(a.lat)) / RAD;
  return COMPASS[Math.round((deg + 360) / 45) % 8];
}
// 좌표가 수 km 어긋날 수 있으므로 소수점 아래는 적지 않고, 100km 부터는 10km 단위로 줄인다.
export function relation(a, b) {
  const km = distanceKm(a, b);
  if (km < .01) return { km: 0, direction: null, text: '대표 좌표가 같음' };
  if (km < 1) return { km: 1, direction: null, text: '1km 안쪽' };
  const rounded = km < 100 ? Math.round(km) : Math.round(km / 10) * 10, direction = directionOf(a, b);
  return { km: rounded, direction, text: `${direction} 약 ${rounded.toLocaleString('en-US')}km` };
}
const degree = (v, plus, minus) => `${v < 0 ? minus : plus} ${Math.abs(v).toFixed(2)}°`;
const position = p => `${degree(p.lat, '북위', '남위')} ${degree(p.lon, '동경', '서경')}`;

// ---------------------------------------------------------------------------

const nameKey = s => String(s).normalize('NFC').toLowerCase().replace(/[\s.]/g, '');
const listed = (items, max = 12) => items.slice(0, max).join(', ') + (items.length > max ? ` 외 ${items.length - max}곳` : '');

export function createCore({ web = new URL('../../web/', import.meta.url), data = new URL('data/', web) } = {}) {
  const read = path => JSON.parse(readFileSync(new URL(path, data), 'utf8'));
  const lazy = make => { let v; return () => (v ??= make()); };
  const index = lazy(() => read('index.json'));
  const places = lazy(() => read('places.json'));
  const versions = lazy(() => read('versions.json'));
  const attribution = lazy(() => read('attribution.json').sources);
  const eraIndex = lazy(() => indexEras(read('eras.json'), read('chapter_eras.json'), read('geo/era_regions.json')));
  const geo = lazy(() => read('geo/meta.json'));
  const layers = lazy(() => ({ land: read('geo/land.json'), lakes: read('geo/lakes.json'), rivers: read('geo/rivers.json'),
    bbox: geo().bbox || GEO_BBOX }));
  const themes = lazy(() => readThemes(readFileSync(new URL('styles.css', web), 'utf8')));

  // 출처 스스로 '위치를 모름' · '지명이 아님'으로 본 곳. places.json 의 좌표는 덜 유력한 후보의 것이라 쓰지 않는다.
  const unsettled = lazy(() => JSON.parse(readFileSync(new URL('unsettled.json', import.meta.url), 'utf8')).places);
  const UNSETTLED = '출처 자료(OpenBible.info)가 위치를 모르거나 지명이 아닐 수 있다고 본 곳';
  const PRIMEVAL = '이 장에는 위치를 확정하기 어려운 지명이 있습니다.';          // 창세기 1–11장(eras.json 의 판정)

  const label = id => `${places()[id].ko || places()[id].en} (${places()[id].en})`;

  // --- 책과 장: `Josh.10` · `여호수아 10장` · `수 10` · `Joshua 10`. 장 단위만 받는다. ---
  function parsePassage(text) {
    const s = String(text ?? '').trim(), example = '예: Josh.10, 여호수아 10장, Joshua 10';
    if (/\d\s*(?:[:.\-–~]|장)\s*\d/.test(s)) throw new InputError(`한 번에 한 장만 받습니다. 절이나 범위는 빼고 적어 주세요: ${s} (${example})`);
    const m = /^(.*?\D)[\s.]*(\d{1,3})\s*[장편]?$/.exec(s);
    if (!m) throw new InputError(`책과 장을 읽지 못했습니다: ${s || '(빈 값)'} (${example})`);
    const key = nameKey(m[1]), ch = Number(m[2]), books = index().books;
    const names = b => [b.id, b.ko, b.abbr, b.en].map(nameKey);
    // 이름이나 약어가 똑같은 책을 먼저 찾고, 없으면 앞부분이 맞는 책이 하나뿐일 때만 고른다.
    let found = books.filter(b => names(b).includes(key));
    if (!found.length && key.length > 1) found = books.filter(b => names(b).some(n => n.startsWith(key)));
    if (!found.length) throw new InputError(`없는 책입니다: ${m[1].trim()} (${example}). 책 ID: ${books.map(b => b.id).join(' ')}`);
    if (found.length > 1) throw new InputError(`어느 책인지 하나로 정해지지 않습니다: ${m[1].trim()} → ${found.map(b => `${b.ko}(${b.id})`).join(', ')}`);
    const b = found[0];
    if (!isValidRef(index(), b.id, ch)) throw new InputError(`${b.ko}에는 ${ch}장이 없습니다. 1–${b.chapters}장까지 있습니다.`);
    return { id: `${b.id}.${ch}`, book: b.id, ch, title: `${b.ko} ${ch}${b.id === 'Ps' ? '편' : '장'}` };
  }

  function versionOf(id) {
    const list = versions().versions, usable = list.filter(v => v.type === 'static').map(v => v.id).join(', ');
    const v = list.find(v => v.id === String(id ?? versions().default).toLowerCase());
    if (!v) throw new InputError(`없는 역본입니다: ${id}. 쓸 수 있는 역본: ${usable}`);
    if (v.type !== 'static') throw new InputError(`${v.short || v.name} 본문은 온라인 전용이라 여기서는 다루지 않습니다. 쓸 수 있는 역본: ${usable}`);
    return v;
  }

  // 한 장을 연다. 뒤의 함수들이 함께 쓰는 재료.
  function open(passage, version) {
    const ref = parsePassage(passage), ver = versionOf(version);
    const chapter = read(`${ver.id}/books/${ref.book}/${ref.ch}.json`);
    const all = chapter.places.map(x => x.p).filter(id => places()[id]), known = id => !(id in unsettled());
    return { ref, ver, chapter, all, ids: all.filter(known), unknown: all.filter(id => !known(id)), era: eraOf(eraIndex(), ref.book, ref.ch) };
  }

  // 지명은 ID 로 고른다. 이 장 안에서 하나로 정해지면 이름으로도 고를 수 있다.
  function placeIn({ ref, all, ids, unknown }, wanted) {
    if (wanted == null || wanted === '') return null;
    const key = nameKey(wanted);
    const found = all.includes(wanted) ? [wanted] : all.filter(id => { const p = places()[id];
      return [p.ko, p.en, p.en.replace(/\s+\d+$/, ''), ...(p.alt_en || [])].some(n => n && nameKey(n) === key); });
    if (found.length === 1 && unknown.includes(found[0])) throw new InputError(`${label(found[0])}: ${UNSETTLED}이라 지도에 표시하지 않습니다.`);
    if (found.length === 1) return found[0];
    if (found.length > 1) throw new InputError(`${ref.title}에 이름이 같은 지명이 ${found.length}곳 있습니다. ID로 골라 주세요: ${found.map(id => `${id} ${label(id)}`).join(', ')}`);
    throw new InputError(`${ref.title}에 나오지 않는 지명입니다: ${wanted}. `
      + (ids.length ? `이 장의 지명: ${listed(ids.map(id => `${id} ${places()[id].ko}`), 30)}` : '이 장에는 위치 자료가 있는 지명이 없습니다.'));
  }

  // --- 출처. 쓰지 않은 것(다른 역본의 본문, 지도를 그리지 않을 때의 지형)만 빼고 모두 적는다. ---
  function sourcesFor(ver, terrain) {
    const texts = versions().versions.filter(v => v.id !== ver.id).map(v => v.attribution);
    return attribution().filter(s => !texts.some(t => t.startsWith(s.text)) && (terrain || s.url !== geo().source_url));
  }
  const attributionLines = (ver, terrain = false) => sourcesFor(ver, terrain).map(s => {
    const who = [s.author && !s.text.includes(s.author) ? s.author : '', s.license].filter(Boolean).join(', ');
    return `${s.text}${who ? ` (${who})` : ''} ${s.url}${s.license_url ? ` · 라이선스 ${s.license_url}` : ''}${s.changes ? ` · 변경: ${s.changes}` : ''}`;
  });
  // 그림에 들어가는 짧은 줄. 저작자 표시 조건이 있는 자료(license_url)를 앞에 모으고 가공했다고 밝힌다.
  function creditPieces(ver) {
    const groups = new Map();
    for (const s of sourcesFor(ver, true)) if (!ver.attribution.startsWith(s.text)) {
      const k = s.license.replace(/ /g, '\u00a0') + (s.license_url ? ',\u00a0가공' : '');   // 라이선스 이름이 줄에서 끊기지 않게
      groups.set(k, [...(groups.get(k) || []), s.text]);
    }
    return [...[...groups].sort((a, b) => b[0].endsWith('가공') - a[0].endsWith('가공')).map(([k, v]) => `${v.join(', ')} (${k})`), ver.attribution];
  }

  // --- 지명 목록 ---
  function listPlaces(passage, { version } = {}) {
    const { ref, ver, chapter, all, unknown, era } = open(passage, version);
    return {
      passage: ref.id, title: ref.title, version: ver.id, version_name: ver.name,
      places: all.map(id => { const p = places()[id], why = unsettled()[id];
        return { id, ko: p.ko, en: p.en, lat: why ? null : p.lat, lon: why ? null : p.lon,
          count: chapter.places.find(x => x.p === id).n, verses: placeVerses(chapter, id), ...(why ? { unsettled: why } : {}) }; }),
      notes: [...(era?.id === 'primeval' ? [`${PRIMEVAL} 좌표는 자료의 대표점일 뿐입니다.`] : []),
        ...(unknown.length ? [`좌표를 적지 않은 지명: ${unknown.map(label).join(', ')}. ${UNSETTLED}입니다.`] : [])],
      attribution: attributionLines(ver),
    };
  }

  // --- 지도 ---
  // tolerance: 지형 윤곽에서 이보다 작은 굴곡(px)을 덜어낸다. 0 이면 웹과 같은 윤곽.
  // maxChars:  SVG 가 이 글자 수를 넘으면 tolerance 를 한 단계씩 올려 줄인다(답에 그대로 싣는 MCP 용). 지명이 아주 많으면 넘을 수 있다.
  // credit:    false 면 출처 줄을 그림에서 뺀다. 그때도 <metadata> 에는 남는다.
  function render(passage, { place, version, theme = 'light', width = DEFAULT_SIZE.width, height = DEFAULT_SIZE.height,
    regions = false, credit = true, tolerance = 0, maxChars = Infinity } = {}) {
    if (!THEMES.includes(theme)) throw new InputError(`theme 은 ${THEMES.join(' 또는 ')} 입니다: ${theme}`);
    for (const [k, v] of Object.entries({ width, height })) {
      const [lo, hi] = SIZE_LIMIT[k];
      if (!Number.isInteger(v) || v < lo || v > hi) throw new InputError(`${k === 'width' ? '폭' : '높이'}은(는) ${lo}–${hi} 사이의 정수(px)입니다: ${v}`);
    }
    const opened = open(passage, version), { ref, ver, chapter, ids, unknown, era } = opened;
    const focus = placeIn(opened, place);
    if (!ids.length) throw new InputError(`${ref.title}에는 지도에 표시할 지명이 없습니다.`
      + (unknown.length ? ` ${unknown.map(label).join(', ')}: ${UNSETTLED}입니다.` : ''));
    const scene = buildScene({ chapter, places: places(), eraIndex: eraIndex(), place: focus, regions });
    scene.others = scene.others.filter(id => !unknown.includes(id));      // 여기까지는 웹의 scene() 과 같다
    const look = themeOf(themes(), theme), primeval = era?.id === 'primeval';

    // 그림 아래에 출처 줄을 두고 그만큼 지도를 낮춘다. 지도와 겹치지 않고, 전체 크기는 요청한 그대로다.
    // 배경 이름이 있는지, 지형 자료 밖이 보이는지는 그려 봐야 안다. 있으면 그 안내를 더해 다시 그린다.
    const [west, south, east, north] = layers().bbox;
    const layout = note => {
      const lines = credit ? wrapPieces([...(primeval ? ['위치를 확정하기 어려운 지명이 있습니다'] : []),
        ...(note.beyond ? ['점선 밖은 지형 자료가 없는 곳'] : []),
        ...(note.names ? ['옅은 이름은 나라·지역의 대략적인 위치'] : []), ...creditPieces(ver)], width - 2 * CREDIT.x) : [];
      const mapHeight = height - (lines.length ? CREDIT.top + lines.length * CREDIT.line + CREDIT.bottom : 0);
      const { root, out } = drawScene(scene, layers(), width, mapHeight);
      const [x0, y0] = out.project(west, north), [x1, y1] = out.project(east, south);
      return { lines, mapHeight, root, out, box: { x0, y0, x1, y1 }, beyond: x0 > 0 || y0 > 0 || x1 < width || y1 < mapHeight };
    };
    let note = { names: false, beyond: false }, drawn;
    for (;;) {
      drawn = layout(note);
      const next = { names: note.names || drawn.out.contextLabels > 0, beyond: note.beyond || drawn.beyond };
      if (next.names === note.names && next.beyond === note.beyond) break;
      note = next;
    }
    const { lines, mapHeight, out, box, beyond } = drawn;

    // 그린 지명과 그 자리. renderScene 은 이름을 얻은 점마다 점에서 시작하는 연결선을 같은 순서로 그으므로,
    // 연결선이 없는 점은 이름 자리를 얻지 못하고 점만 남은 곳이다.
    const of = (tag, test = () => true) => drawn.root.children.filter(c => c.tag === tag && test(c));
    const lead = of('line'), names = of('text', c => !c.attrs.has('class'));
    let k = 0;
    const dots = of('circle', c => c.attrs.has('data-place')).map(c => {
      const at = n => c.getAttribute(n), id = at('data-place'), p = places()[id];
      const labeled = !!lead[k] && lead[k].getAttribute('x1') === at('cx') && lead[k].getAttribute('y1') === at('cy')
        && names[k].textContent === c.textContent;
      if (labeled) k++;
      return { id, ko: p.ko, en: p.en, lat: p.lat, lon: p.lon, x: Number(at('cx')), y: Number(at('cy')), labeled };
    });
    // 지형 자료에서 너무 먼 곳은 웹의 이동 한계(clampView)에 걸려 그림 밖에 놓인다. 빈 지도를 내지 않고 까닭을 말한다.
    const seen = d => d.x >= 0 && d.x <= width && d.y >= 0 && d.y <= mapHeight;
    const outside = ids.filter(id => !dots.some(d => d.id === id && seen(d)));
    if (outside.length === ids.length || outside.includes(focus)) throw new InputError(`${ref.title}의 지명 가운데 `
      + `${listed(outside.map(label))}은(는) 지형 자료(동경 ${west}–${east}°, 북위 ${south}–${north}°)에서 너무 멀어 지도로 그리지 못합니다. 좌표는 지명 목록에 있습니다.`);
    const unlabeled = dots.filter(d => !d.labeled);
    const contextNames = of('text', c => c.getAttribute('class') === 'context-label').map(c => c.textContent);

    // 표시 범위(경위도). project 는 두 축이 따로 곧은 변환이라 두 점이면 거꾸로 풀 수 있다.
    const [ax, ay] = out.project(0, 0), [bx, by] = out.project(1, 1);
    const lon = x => (x - ax) / (bx - ax), lat = y => (y - ay) / (by - ay);
    const range = { west: lon(0), east: lon(width), south: lat(mapHeight), north: lat(0) };

    const notes = [
      ...(primeval ? [`${PRIMEVAL} 점은 자료의 대표 좌표일 뿐입니다.`] : []),
      ...(unknown.length ? [`그리지 않은 지명: ${unknown.map(label).join(', ')}. ${UNSETTLED}입니다.`] : []),
      ...(outside.length ? [`그림 밖에 있는 지명 ${outside.length}곳: ${listed(outside.map(id => places()[id].ko))}.`] : []),
      ...(unlabeled.length ? [`이름 자리가 모자라 점만 찍은 지명 ${unlabeled.length}곳: ${listed(unlabeled.map(d => d.ko))}. 크기를 키우면 이름이 더 나옵니다.`] : []),
      ...(beyond ? [`점선 밖은 해안선 자료가 없는 곳(자료 범위는 동경 ${west}–${east}°, 북위 ${south}–${north}°)이라 바탕을 비웠습니다. 지명의 점은 점선 밖에도 찍습니다.`] : []),
      ...(contextNames.length ? [`옅은 이름(${contextNames.join(', ')})은 나라·지역의 대략적인 위치이며, 국경이나 지배 범위가 아닙니다.`] : []),
    ];
    const attribution = attributionLines(ver, true);
    const finish = tol => {
      const { root } = tol === 0 ? drawn : { root: drawScene(scene, layers(), width, mapHeight).root };
      trimPaths(root, width, mapHeight, { tolerance: tol, grid: tol >= .5 ? 1 : .01 });
      paint(root, look);
      root.setAttribute('font-family', SANS);
      if (beyond) leaveUnknownBlank(root, box, width, mapHeight, look);
      if (regions && scene.regions.length) root.append(eraBadge(look));
      if (lines.length) {
        root.append(node('rect', { x: 0, y: mapHeight, width, height: height - mapHeight, fill: parseColor(look.color('--panel-bg')).color }),
          ...lines.map((t, i) => node('text', { x: CREDIT.x, y: mapHeight + CREDIT.top + (i + 1) * CREDIT.line - 3,
            'font-size': CREDIT.size, fill: parseColor(look.color('--label-dim')).color }, t)));
        root.setAttribute('height', height);
        root.setAttribute('viewBox', `0 0 ${width} ${height}`);
      }
      root.children.unshift(node('title', {}, `${ref.title} 지도`),
        node('desc', {}, ['점은 지명의 대표 좌표입니다. 실제 이동 경로나 걸린 시간을 나타내지 않습니다. 해안선·강·호수는 현대 지형 자료입니다.', ...notes].join(' ')),
        node('metadata', {}, '출처\n' + attribution.map(a => '- ' + a).join('\n') + '\n'));
      return serialize(root) + '\n';
    };
    let used = tolerance, svg = finish(used);
    for (const t of [.25, .5, 1, 2, 4]) {
      if (svg.length <= maxChars || t > width / 640) break;     // 폭 640 에서 1px 보다 거칠게 만들지 않는다
      if (t > used) svg = finish(used = t);
    }
    return { svg, passage: ref.id, title: ref.title, version: ver.id, version_name: ver.name, theme, width, height, map_height: mapHeight,
      place: focus, places: dots.filter(seen), context_names: contextNames, range, tolerance: used, notes, attribution };
  }

  // --- 글 설명: 어떤 지명이 어디에 있고, 서로 어느 방향으로 직선거리가 얼마인지. ---
  function describe(passage, { place, version } = {}) {
    const opened = open(passage, version), { ref, ver, chapter, ids, unknown, era } = opened;
    const chosen = placeIn(opened, place), P = places();
    const count = id => chapter.places.find(x => x.p === id).n;
    const verses = id => `${placeVerses(chapter, id).join(', ')}절`, where = id => `${position(P[id])} · ${verses(id)}`;
    const head = [`${ref.title}의 지명 지도 (${ver.name})`, ''];
    const tail = [...(unknown.length ? ['', `지도에 그리지 않은 지명 — ${UNSETTLED}`, ...unknown.map(id => `- ${label(id)}: ${verses(id)}`)] : []),
      '', ...(ids.length ? ['좌표는 출처 자료의 대표점입니다. 실제 위치를 두고 의견이 갈리는 곳도 있습니다.', ''] : []),
      '출처', ...attributionLines(ver).map(a => '- ' + a)];
    const done = (base, body) => ({ passage: ref.id, title: ref.title, base, text: [...head, ...body, ...tail].join('\n') + '\n' });

    if (!ids.length) return done(null, [`이 장에는 지도에 표시할 지명이 없습니다.`]);
    const out = [`지도에 표시하는 지명은 ${ids.length}곳입니다.`];
    // 창세기 1–11장: 위치를 확정하기 어려운 지명이 섞여 있으므로 방향과 거리를 말하지 않는다(eras.json 의 판정).
    if (era?.id === 'primeval') return done(null, [...out,
      '위치를 확정하기 어려운 지명이 있어 방향과 거리는 적지 않습니다.', '', ...ids.map(id => `- ${label(id)}: ${where(id)}`)]);
    const most = Math.max(...ids.map(count)), top = ids.filter(id => count(id) === most), base = chosen || top[0];
    const rest = ids.filter(id => id !== base).sort((a, b) => distanceKm(P[base], P[a]) - distanceKm(P[base], P[b]));
    const why = chosen ? '' : top.length === 1 ? ` (이 장에 가장 많이 나오는 지명, ${most}회)` : most === 1 ? ' (이 장에 가장 먼저 나오는 지명)'
      : ` (이 장에 가장 많이 나오는 지명 가운데 먼저 나오는 곳, ${most}회)`;
    if (rest.length) out.push(`기준: ${P[base].ko}${why}. 가까운 곳부터 적습니다.`);
    out.push('', `- ${label(base)}: ${rest.length ? '기준 · ' : ''}${where(base)}`,
      ...rest.map(id => `- ${label(id)}: ${relation(P[base], P[id]).text} · ${where(id)}`));
    const pairs = rest.flatMap((a, i) => rest.slice(i + 1).map(b => [a, b]));
    const between = ([a, b]) => { const r = relation(P[a], P[b]);
      return r.direction ? `${P[a].ko}에서 ${P[b].ko}까지: ${r.text}` : `${label(a)}와(과) ${label(b)}: ${r.text}`; };
    if (pairs.length && ids.length <= 5) out.push('', '나머지 지명 사이', ...pairs.map(p => '- ' + between(p)));
    else if (pairs.length) {
      const all = [...pairs, ...rest.map(id => [base, id])];
      const far = all.reduce((x, y) => (distanceKm(P[y[0]], P[y[1]]) > distanceKm(P[x[0]], P[x[1]]) ? y : x));
      out.push('', `가장 멀리 떨어진 두 곳: ${between(far)}`);
    }
    if (rest.length) out.push('', '방향과 거리는 대표 좌표 사이를 직선으로 잰 값입니다. 실제 이동 경로나 걸린 시간이 아닙니다.',
      '나라·지방·바다처럼 넓은 곳도 대표점 하나로 계산했습니다.');
    return done(base, out);
  }

  return { parsePassage, listPlaces, render, describe };
}
