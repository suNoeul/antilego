// Spike 10: 지형 렌더 어댑터. 본문·해시·시대 판정은 app.js가 소유한다.
// 외부 지도 스타일/도로/위성/OSM 없이 기존 Natural Earth + 공개 DEM만 사용한다.
import { regionOpacity, layoutRegionLabels } from './region-labels.js?v=__V__';
export const TERRAIN_BOUNDS = [8, 24, 50, 43];
export const MAX_PITCH = 55;
export const DEM_URL = 'https://tiles.mapterhorn.com/{z}/{x}/{y}.webp';
// 지형을 어떻게 보일지(선택 사항). 기본값은 패널 지도 그대로이며, 무대(?lab=stage)만 바꿔 쓴다.
export const DEFAULT_LOOK = Object.freeze({ exaggeration: 1, relief: 'calm', tint: false, sky: false, mask: false });
export const lookOf = look => ({ ...DEFAULT_LOOK,
  exaggeration: [1, 2, 3].includes(Number(look?.exaggeration)) ? Number(look.exaggeration) : 1,
  relief: look?.relief === 'bold' ? 'bold' : 'calm', tint: look?.tint === true, sky: look?.sky === true, mask: look?.mask === true });
// 하늘과 지평선. 많이 기울였을 때(60° 이상) 먼 땅이 안개로 옅어지며 지평선이 생긴다.
const SKY = {
  light: { 'sky-color': '#c9dbe4', 'horizon-color': '#f1ece0', 'fog-color': '#f3eee3' },
  dark: { 'sky-color': '#0f171c', 'horizon-color': '#2b2a25', 'fog-color': '#252320' },
};
const skyOf = (colors, look) => (look.sky ? { ...SKY[colors.dark ? 'dark' : 'light'],
  'fog-ground-blend': .55, 'horizon-fog-blend': .7, 'sky-horizon-blend': .8, 'atmosphere-blend': 0 } : undefined);
// 음영 'bold': 기울인 큰 화면에서 능선과 골짜기가 읽히도록 그림자를 짙게, 세기를 두 배로 한 값. 'calm'은 패널 값이다.
const BOLD_SHADE = { light: { shadow: '#4e5440', highlight: '#ffffff' }, dark: { shadow: '#06090a', highlight: '#a8a48c' } };
const reliefPaint = (colors, look) => {
  const bold = look.relief === 'bold' ? BOLD_SHADE[colors.dark ? 'dark' : 'light'] : null;
  return {
    'hillshade-shadow-color': bold ? bold.shadow : colors.shadow, 'hillshade-highlight-color': bold ? bold.highlight : colors.highlight,
    'hillshade-accent-color': colors.accent, 'hillshade-exaggeration': bold ? .8 : .4,
    'hillshade-illumination-direction': 315, 'hillshade-illumination-anchor': 'map',
  };
};
// 고도에 따른 옅은 색(높이 m, 색). 해수면(0m)은 투명해서 바다가 그대로 비치고, 해수면 아래의 땅은 회녹색으로 드러난다.
export const TINT_STOPS = {
  light: [[-430, '#86967c'], [-200, '#a3ae93'], [-40, '#bfc7a9'], [0, 'rgba(191,199,169,0)'], [.5, 'rgba(219,226,200,0)'],
    [40, '#dbe2c8'], [200, '#e6e8cf'], [400, '#efe8cb'], [600, '#efdfba'], [800, '#e8d1a8'], [1000, '#e0c49b'],
    [1500, '#d2b28c'], [2200, '#c4a487'], [3000, '#d6cbc0'], [4000, '#efebe5']],
  dark: [[-430, '#46553f'], [-200, '#3b4837'], [-40, '#323c30'], [0, 'rgba(50,60,48,0)'], [.5, 'rgba(44,49,40,0)'],
    [40, '#2c3128'], [200, '#33352a'], [400, '#3b382b'], [600, '#443d2d'], [800, '#4d4431'], [1000, '#564b35'],
    [1500, '#63553d'], [2200, '#716248'], [3000, '#857a6b'], [4000, '#a09889']],
};
// 색 레이어는 전용 DEM 소스('tint')를 쓴다. 이미 타일을 받은 소스에 레이어를 더하면 MapLibre가 그 소스를 다시 읽는데,
// raster-dem 타일은 그때 'reloading' 상태에 머물러 지도가 끝내 '다 그림(idle)'이 되지 않는다.
const demSource = () => ({ type: 'raster-dem', tiles: [DEM_URL], encoding: 'terrarium',
  tileSize: 512, maxzoom: 12, bounds: TERRAIN_BOUNDS });
const tintLayer = colors => ({ id: 'tint', type: 'color-relief', source: 'tint', paint: {
  'color-relief-color': ['interpolate', ['linear'], ['elevation'], ...TINT_STOPS[colors.dark ? 'dark' : 'light'].flat()],
  'color-relief-opacity': .75,
} });
// 카스피해는 수면이 해수면보다 28m 낮아서, 고도 색만 입히면 '해수면보다 낮은 땅'으로 읽힌다.
// 육지 자료에서 범위의 북동쪽 모서리에 닿은 물가를 떼어 내 바다색으로 덮는다. 새 자료를 들이지 않고, 그려진 해안선과도 어긋나지 않는다.
export function caspianSea(land) {
  const [, , east, north] = TERRAIN_BOUNDS, edge = ([x, y]) => x === east || y === north, seas = [];
  for (const f of land?.features || []) {
    const polygons = f.geometry?.type === 'MultiPolygon' ? f.geometry.coordinates : f.geometry?.type === 'Polygon' ? [f.geometry.coordinates] : [];
    for (const [ring = []] of polygons) for (let i = 0; i < ring.length - 1; i++) {
      if (!edge(ring[i]) || edge(ring[i + 1])) continue;
      let j = i + 1;
      while (j < ring.length && !edge(ring[j]) && ring[j][0] > 46 && ring[j][1] > 36) j++;
      if (j >= ring.length || !edge(ring[j]) || ring[i][0] < 46 || ring[j][1] < 36) continue;
      // 물가의 한쪽 끝이 위쪽 변이고 다른 끝이 오른쪽 변이면 모서리를 거쳐 닫는다.
      const corner = (ring[i][1] === north) !== (ring[j][1] === north) ? [[east, north]] : [];
      seas.push([[...ring.slice(i, j + 1), ...corner, ring[i]]]);
    }
  }
  return fc(seas.length ? [{ type: 'Feature', properties: {}, geometry: { type: 'MultiPolygon', coordinates: seas } }] : []);
}
const caspianLayer = colors => ({ id: 'caspian', type: 'fill', source: 'caspian', paint: { 'fill-color': colors.sea } });
// 육지·강·호수 자료는 TERRAIN_BOUNDS로 잘려 있다. 그 밖은 땅인지 바다인지 그릴 수 없으므로 바다색으로 두지 않고
// 중립색으로 가린다(세계 전체에서 범위 상자를 뺀 다각형 + 경계선).
const MASK = { light: { fill: '#e4e0d7', edge: '#b3aa9b' }, dark: { fill: '#151311', edge: '#4d463d' } };
const outside = () => {
  const [w, s, e, n] = TERRAIN_BOUNDS, box = [[w, s], [w, n], [e, n], [e, s], [w, s]];
  return fc([{ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [
    [[-180, -85.0511], [180, -85.0511], [180, 85.0511], [-180, 85.0511], [-180, -85.0511]], box] } },
  { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: box } }]);
};
const maskLayers = colors => {
  const tone = MASK[colors.dark ? 'dark' : 'light'];
  // 채움 레이어는 선 도형도 면으로 칠하므로 둘 다 도형 종류를 거른다.
  const only = type => ['==', ['geometry-type'], type];
  return [{ id: 'outside', type: 'fill', source: 'outside', filter: only('Polygon'), paint: { 'fill-color': tone.fill, 'fill-antialias': false } },
    { id: 'outside-edge', type: 'line', source: 'outside', filter: only('LineString'), paint: { 'line-color': tone.edge, 'line-width': 1.2 } }];
};
const VENDOR = './vendor/maplibre-gl-5.20.0/';
const empty = () => ({ type: 'FeatureCollection', features: [] });
const fc = features => ({ type: 'FeatureCollection', features });
const valid = p => p && Number.isFinite(p.lon) && Number.isFinite(p.lat)
  && p.lon >= 8 && p.lon <= 50 && p.lat >= 24 && p.lat <= 43;
const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// 최초 열기·새 장·명시적 초기화의 범위. 선택 지명과 같은 장의 가까운 지명을 함께 담는다.
export function sceneBounds(scene) {
  const focus = (scene.focus || []).map(id => scene.places[id]).filter(valid);
  const others = (scene.others || []).map(id => scene.places[id]).filter(valid);
  const points = focus.length ? [...focus, ...others.filter(p => focus.some(f =>
    Math.abs(p.lon - f.lon) <= .15 && Math.abs(p.lat - f.lat) <= .12))] : others;
  if (!points.length) return [[34.7, 31.3], [35.7, 32.3]];
  const lons = points.map(p => p.lon), lats = points.map(p => p.lat);
  const x = (Math.min(...lons) + Math.max(...lons)) / 2;
  const y = (Math.min(...lats) + Math.max(...lats)) / 2;
  const dx = Math.max(.045, (Math.max(...lons) - Math.min(...lons)) * .65);
  const dy = Math.max(.035, (Math.max(...lats) - Math.min(...lats)) * .65);
  return [[Math.max(8, x - dx), Math.max(24, y - dy)],
    [Math.min(50, x + dx), Math.min(43, y + dy)]];
}

// 화면의 이름만 옮긴다. 점은 실제 좌표에 유지하는 DOM 없는 라벨 배치 계산.
export function placeLabels(items, width, height) {
  const boxes = [], result = new Map();
  const intersects = (a, b, gap = 4) => a[0] < b[2] + gap && a[2] > b[0] - gap
    && a[1] < b[3] + gap && a[3] > b[1] - gap;
  const inside = b => b[0] >= 8 && b[1] >= 8 && b[2] <= width - 8 && b[3] <= height - 46;
  const points = items.filter(m => !m.region).map(m => [m.x - 5, m.y - 5, m.x + 5, m.y + 5]);
  for (const m of [...items].sort((a, b) => Number(a.region) - Number(b.region)
    || Number(b.focus) - Number(a.focus))) {
    let picked = null;
    for (const gap of [10, 24, 42, 64]) {
      const offsets = [[-m.w / 2, -gap - m.h], [gap, -m.h / 2], [-m.w / 2, gap],
        [-gap - m.w, -m.h / 2], [gap, -gap - m.h], [-gap - m.w, -gap - m.h],
        [gap, gap], [-gap - m.w, gap]];
      for (const [dx, dy] of offsets) {
        const b = [m.x + dx, m.y + dy, m.x + dx + m.w, m.y + dy + m.h];
        if (inside(b) && !boxes.some(r => intersects(b, r)) && !points.some(r => intersects(b, r, 2))) {
          picked = b; break;
        }
      }
      if (picked) break;
    }
    // 공간이 부족해도 선택 이름은 남긴다. 나머지는 점·접근성 이름을 유지한다.
    if (!picked && m.focus && width >= m.w + 16 && height >= m.h + 54) {
      const x = Math.max(8, Math.min(width - m.w - 8, m.x - m.w / 2));
      const y = Math.max(8, Math.min(height - m.h - 46, m.y - m.h - 10));
      picked = [x, y, x + m.w, y + m.h];
    }
    if (picked) boxes.push(picked);
    result.set(m.id, picked);
  }
  return result;
}

export function terrainStyle(layers, colors, regions = [], look = DEFAULT_LOOK) {
  look = lookOf(look);
  const dem = demSource();
  const geo = data => ({ type: 'geojson', data: data || empty(), tolerance: .2 });
  return {
    version: 8,
    transition: { duration: 0, delay: 0 },
    sources: {
      elevation: { ...dem }, relief: { ...dem }, ...(look.tint ? { tint: { ...dem }, caspian: geo(caspianSea(layers.land)) } : {}),
      land: geo(layers.land), lakes: geo(layers.lakes), rivers: geo(layers.rivers),
      regions: geo(regionData(regions)), ...(look.mask ? { outside: geo(outside()) } : {}),
    },
    terrain: { source: 'elevation', exaggeration: look.exaggeration },
    ...(look.sky ? { sky: skyOf(colors, look) } : {}),
    layers: [
      { id: 'sea', type: 'background', paint: { 'background-color': colors.sea } },
      { id: 'land', type: 'fill', source: 'land', paint: { 'fill-color': colors.land } },
      ...(look.tint ? [tintLayer(colors)] : []),
      { id: 'relief', type: 'hillshade', source: 'relief', paint: reliefPaint(colors, look) },
      ...(look.tint ? [caspianLayer(colors)] : []),
      { id: 'regions', type: 'fill', source: 'regions', paint: {
        'fill-color': ['match', ['get', 'tone'], 1, colors.regionFill[1], 2, colors.regionFill[2], colors.regionFill[0]],
      } },
      { id: 'region-lines', type: 'line', source: 'regions', paint: {
        'line-color': ['match', ['get', 'tone'], 1, colors.regionLine[1], 2, colors.regionLine[2], colors.regionLine[0]],
        'line-width': 1, 'line-dasharray': [2, 2],
      } },
      { id: 'coast', type: 'line', source: 'land', paint: { 'line-color': colors.coast, 'line-width': .65 } },
      { id: 'lakes', type: 'fill', source: 'lakes', paint: { 'fill-color': colors.sea } },
      { id: 'lake-edge', type: 'line', source: 'lakes', paint: { 'line-color': colors.coast, 'line-width': .5 } },
      { id: 'rivers', type: 'line', source: 'rivers', paint: { 'line-color': colors.river,
        'line-width': ['interpolate', ['linear'], ['zoom'], 5, .5, 11, 1.4] } },
      ...(look.mask ? maskLayers(colors) : []),
    ],
  };
}

function regionData(regions) {
  return fc(regions.filter(f => f?.properties?.render === 'blob'
    && ['Polygon', 'MultiPolygon'].includes(f.geometry?.type))
    .map((f, i) => ({ ...f, properties: { ...f.properties, tone: i % 3 } })));
}

function palette() {
  const css = getComputedStyle(document.documentElement);
  const get = k => css.getPropertyValue('--' + k).trim();
  return { dark: document.documentElement.dataset.theme === 'dark',
    sea: get('sea'), land: get('land'), coast: get('coast'), river: get('river'),
    shadow: get('terrain-shadow'), highlight: get('terrain-highlight'), accent: get('terrain-accent'),
    regionFill: ['a', 'b', 'c'].map(k => get('region-' + k)),
    regionLine: ['a', 'b', 'c'].map(k => get('region-' + k + '-line')) };
}

let library;
function loadLibrary() {
  if (library) return library;
  library = Promise.all(['css', 'js'].map(ext => new Promise((resolve, reject) => {
    const el = document.createElement(ext === 'css' ? 'link' : 'script');
    const url = VENDOR + 'maplibre-gl.' + ext;
    if (ext === 'css') { el.rel = 'stylesheet'; el.href = url; }
    else { el.src = url; el.async = true; }
    const timer = setTimeout(() => { el.remove(); reject(new Error('지도 엔진 시간 초과')); }, 12000);
    el.onload = () => { clearTimeout(timer); resolve(); };
    el.onerror = () => { clearTimeout(timer); el.remove(); reject(new Error('지도 엔진 로드 실패')); };
    document.head.append(el);
  }))).then(() => {
    if (!window.maplibregl) throw new Error('지도 엔진 없음');
    return window.maplibregl;
  }).catch(e => { library = null; throw e; });
  return library;
}

export async function createTerrain(options) {
  const lib = await loadLibrary();
  if (!options.isOpen()) return null; // 내려받는 동안 닫혔으면 GPU/타일 요청을 시작하지 않는다.
  lib.setWorkerCount(2);
  lib.setMaxParallelImageRequests(6);
  return new TerrainMap(lib, options);
}

export class TerrainMap {
  constructor(lib, options) {
    this.lib = lib;
    this.options = options;
    this.ready = false;
    this.disposed = false;
    this.markers = [];
    this.contextMarkers = [];
    this.scene = options.scene;
    this.key = options.key;
    this.look = DEFAULT_LOOK;
    this.holders = new Set();      // 자동 맞춤을 꺼 둔 실험 기능의 이름
    this.overlays = new Map();     // 덧그림 이름 → { sources, layers, onError }
    this.overlayIds = new Map();   // 덧그림의 소스·레이어 id → 이름. 지운 뒤 늦게 오는 오류도 알아보게 남겨 둔다.
    this.guard = null;             // 덧그림을 손대는 동안 난 오류를 모으는 자리
    this.map = new lib.Map({
      container: options.container, style: terrainStyle(options.layers, palette(), this.scene.regions),
      center: [35.2, 31.8], zoom: 7, minZoom: 4, maxZoom: 12.5, maxPitch: MAX_PITCH,
      maxBounds: [[8, 24], [50, 43]], renderWorldCopies: false,
      attributionControl: false, canvasContextAttributes: { antialias: false },
      pixelRatio: Math.min(window.devicePixelRatio || 1, 1.5), maxTileCacheSize: 40,
      pitchWithRotate: true, touchPitch: true, fadeDuration: 0,
    });
    this.map.getCanvas().setAttribute('aria-label', '지형 지도. 방향키로 이동, 더하기·빼기로 확대·축소. 지형 보기 버튼으로 기울이기');
    this.map.getCanvas().setAttribute('aria-describedby', 'region-context-note');
    // 키보드와 별도 버튼을 모두 제공한다. 제스처를 모르는 사용자도 같은 화면을 볼 수 있다.
    this.map.on('load', () => {
      if (this.disposed) return;
      this.loaded = true;
      this.update(this.scene, this.key, true);
      this.checkReady();
    });
    this.map.on('sourcedata', e => {
      if (e.sourceId === 'elevation' && e.tile?.state === 'loaded') this.demSeen = true;
      this.checkReady();
    });
    this.map.on('error', e => this.onMapError(e));
    this.map.on('webglcontextlost', () => this.fail());
    this.map.on('move', () => { this.layoutLabels(); options.onChange(this); });
    this.map.on('render', () => this.layoutLabels());
    this.map.on('idle', () => this.layoutLabels());
    document.fonts?.ready.then(() => this.layoutLabels());
    // 초기 지형이 끝없이 대기해도 읽기를 막지 않는다.
    this.timer = setTimeout(() => this.fail(), 15000);
    this.fit(false);
  }

  checkReady() {
    if (this.disposed || this.ready || !this.loaded || !this.demSeen) return;
    clearTimeout(this.timer);
    this.ready = true;
    this.options.onReady(this);
    this.layoutLabels();
  }

  fail() {
    if (this.disposed || this.failing) return;
    this.failing = true;
    // MapLibre 이벤트 처리 중에 GPU 자원을 제거하지 않는다.
    queueMicrotask(() => {
      if (this.disposed) return;
      this.destroy();
      this.options.onFail();
    });
  }

  update(scene, key, force = false) {
    if (this.disposed) return;
    const changed = this.key !== key;
    const chapterChanged = this.key.split('/')[0] !== key.split('/')[0];
    const overlays = force || this.scene.regions !== scene.regions;
    const contextChanged = force || this.scene.contextLabels !== scene.contextLabels;
    const ids = s => [...new Set([...(s.focus || []), ...(s.others || [])])].sort().join('|');
    const labels = force || overlays || ids(this.scene) !== ids(scene) || this.scene.places !== scene.places;
    this.scene = scene;
    this.key = key;
    if (!this.loaded) return;
    if (overlays) this.map.getSource('regions').setData(regionData(scene.regions || []));
    if (contextChanged) this.makeContextLabels();
    if (labels) this.makeLabels();
    else this.selectLabels();
    if (this.viewHeld && !force) return;
    if (force || chapterChanged) this.fit(false);
    else if (changed && this.options.isOpen()) this.revealSelection();
  }

  selectLabels() {
    for (const m of this.markers) {
      m.focus = !!m.id && (this.scene.focus || []).includes(m.id);
      m.el.classList.toggle('is-focus', m.focus);
      if (m.id) m.el.setAttribute('aria-pressed', String(m.focus));
    }
    this.layoutLabels();
  }

  revealSelection() {
    const id = this.scene.focus?.[0];
    const p = this.scene.places[id];
    // 연속 선택은 앞의 이동을 멈추고 최신 선택만 따른다.
    this.map.stop();
    if (!valid(p)) return; // 같은 장에서 선택만 해제하면 시점을 초기화하지 않는다.
    const pt = this.map.project([p.lon, p.lat]);
    const { clientWidth: w, clientHeight: h } = this.options.container;
    if (pt.x >= 32 && pt.x <= w - 32 && pt.y >= 32 && pt.y <= h - 56) return;
    this.map.easeTo({ center: [p.lon, p.lat], zoom: this.map.getZoom(),
      pitch: this.map.getPitch(), bearing: this.map.getBearing(),
      duration: reducedMotion() ? 0 : 400 });
  }

  makeLabels() {
    this.markers.forEach(m => m.marker.remove());
    this.markers = [];
    const add = (at, text, focus, id, region = false) => {
      const el = document.createElement(id ? 'button' : 'div');
      el.className = 'terrain-label' + (focus ? ' is-focus' : '') + (region ? ' is-region' : '');
      const name = document.createElement('span');
      name.textContent = text;
      el.append(name);
      if (id) {
        el.dataset.place = id;
        el.title = text;
        el.type = 'button';
        el.setAttribute('aria-label', text + ' 위치 선택');
        el.setAttribute('aria-pressed', String(focus));
        el.addEventListener('click', e => { e.stopPropagation(); this.options.onSelect(id); });
      }
      const marker = new this.lib.Marker({ element: el, anchor: 'center' })
        .setLngLat(at).addTo(this.map);
      this.markers.push({ marker, el, name, focus, at, id, region, layoutId: this.markers.length });
    };
    const { focus = [], others = [], places = {}, regions = [] } = this.scene;
    [...new Set([...focus, ...others])].forEach(id => {
      const p = places[id];
      if (valid(p)) add([p.lon, p.lat], p.ko || p.en || id, focus.includes(id), id);
    });
    for (const f of this.scene.contextLabels ? [] : regions) {
      const p = f.properties;
      const at = p?.render === 'label_only' && f.geometry?.type === 'Point' ? f.geometry.coordinates : p?.rep;
      if (at && p?.polity_ko) add(at, p.polity_ko + ' · 대략', false, null, true);
    }
    this.layoutLabels();
  }

  makeContextLabels() {
    this.contextMarkers.forEach(m => m.marker.remove());
    this.contextMarkers = (this.scene.contextLabels || []).map(item => {
      const el = document.createElement('div'), name = document.createElement('span');
      el.className = 'terrain-context';
      el.dataset.region = item.key;
      name.textContent = item.label;
      el.append(name);
      // 나라 이름은 위치 핀이 아니므로 산 뒤 가림에 따른 진하기 변화도 적용하지 않는다.
      const marker = new this.lib.Marker({ element: el, anchor: 'center', opacity: '1', opacityWhenCovered: '1' })
        .setLngLat(item.at).addTo(this.map);
      return { ...item, el, name, marker };
    });
  }

  layoutContextLabels(bounds, occupied, visiblePlaces) {
    const lat = this.map.getCenter().lat;
    const scale = 512 * 2 ** this.map.getZoom() / (360 * Math.cos(lat * Math.PI / 180));
    const opacity = regionOpacity(scale);
    const names = new Set(visiblePlaces.filter(m => !m.region).map(m => m.name.textContent));
    const candidates = this.contextMarkers.filter(m => opacity > .01 && !names.has(m.label)).map(m => {
      const r = m.el.getBoundingClientRect();
      return { ...m, x: r.left - bounds.left, y: r.top - bounds.top,
        w: m.name.offsetWidth, h: m.name.offsetHeight };
    });
    const positions = layoutRegionLabels(candidates, bounds.width, bounds.height, occupied);
    for (const m of this.contextMarkers) {
      const b = positions.get(m.key);
      m.el.style.visibility = b ? '' : 'hidden';
      // Marker의 지형 가림 처리가 루트 opacity를 갱신하므로 글자에 적용한다.
      m.name.style.opacity = opacity;
      if (!b) continue;
      const r = m.el.getBoundingClientRect();
      m.name.style.transform = `translate(${b[0] - r.left + bounds.left}px, ${b[1] - r.top + bounds.top}px)`;
    }
  }

  layoutLabels() {
    if (this.disposed || !this.options.isOpen()) return;
    const bounds = this.options.container.getBoundingClientRect();
    // Marker가 지형 높이를 반영해 배치한 점을 기준으로 이름만 배치한다.
    const visible = [];
    for (const m of this.markers) {
      const r = m.el.getBoundingClientRect();
      const x = r.left + r.width / 2 - bounds.left, y = r.top + r.height / 2 - bounds.top;
      const inside = x >= 4 && x <= bounds.width - 4 && y >= 4 && y <= bounds.height - 40;
      m.el.style.visibility = inside ? '' : 'hidden';
      if (inside) visible.push({ ...m, id: m.layoutId, x, y, w: m.name.offsetWidth, h: m.name.offsetHeight });
      else { m.name.style.visibility = 'hidden'; m.el.style.setProperty('--leader-length', '0px'); }
    }
    const positions = placeLabels(visible, bounds.width, bounds.height);
    for (const m of visible) {
      const b = positions.get(m.id);
      m.name.style.visibility = b ? '' : 'hidden';
      if (m.region) m.el.style.visibility = b ? '' : 'hidden';
      if (!b) { m.el.style.setProperty('--leader-length', '0px'); continue; }
      m.name.style.transform = `translate(${b[0] - m.x}px, ${b[1] - m.y}px)`;
      const dx = Math.max(b[0], Math.min(b[2], m.x)) - m.x;
      const dy = Math.max(b[1], Math.min(b[3], m.y)) - m.y;
      m.el.style.setProperty('--leader-length', m.region ? '0px' : Math.hypot(dx, dy) + 'px');
      m.el.style.setProperty('--leader-angle', Math.atan2(dy, dx) + 'rad');
    }
    this.layoutContextLabels(bounds, [...positions.values()].filter(Boolean).concat(
      visible.filter(m => !m.region).map(m => [m.x - 6, m.y - 6, m.x + 6, m.y + 6])), visible);
  }

  // whole: 고른 지명이 있어도 그 장의 장면 전체에 맞춘다(무대). 기본은 고른 지명에 맞춘다.
  fit(animate = true, { whole = false } = {}) {
    const { focus = [], others = [] } = this.scene;
    this.map.fitBounds(sceneBounds(whole ? { ...this.scene, focus: [], others: [...focus, ...others] } : this.scene), {
      padding: { top: 42, bottom: 60, left: 35, right: 35 }, maxZoom: 12,
      pitch: 0, bearing: 0, duration: animate && !reducedMotion() ? 300 : 0,
    });
  }

  tilt() {
    const tilted = this.map.getPitch() > 5;
    this.map.easeTo({ pitch: tilted ? 0 : 50, bearing: 0,
      duration: reducedMotion() ? 0 : 350 });
  }

  zoom(delta) {
    const id = this.scene.focus?.[0], p = this.scene.places[id];
    this.map.easeTo({ zoom: Math.max(4, Math.min(12.5, this.map.getZoom() + delta)),
      ...(valid(p) ? { around: [p.lon, p.lat] } : {}), duration: reducedMotion() ? 0 : 200 });
  }

  theme() {
    if (!this.loaded || this.disposed) return;
    // 3D에 드레이프한 색상 텍스처가 이전 팔레트를 캐시하지 않게 무효화한다.
    // 카메라·GeoJSON·이미 받아 둔 DEM 소스는 그대로 유지한다.
    this.map.setTerrain(null);
    for (const layer of terrainStyle(this.options.layers, palette(), [], this.look).layers) {
      for (const [key, value] of Object.entries(layer.paint || {})) this.map.setPaintProperty(layer.id, key, value);
    }
    if (this.look.sky) this.map.setSky(skyOf(palette(), this.look));
    this.map.setTerrain({ source: 'elevation', exaggeration: this.look.exaggeration });
  }

  // 보기를 바꾼다(높이 과장, 음영 세기, 고도 색, 하늘, 범위 밖 가리기). 패널 지도는 부르지 않으며, 무대가 닫힐 때 DEFAULT_LOOK으로 되돌린다.
  setLook(patch = {}) {
    if (!this.loaded || this.disposed) return this.look;
    const prev = this.look, look = lookOf({ ...prev, ...patch }), colors = palette();
    if (Object.keys(look).every(k => look[k] === prev[k])) return prev;
    this.look = look;
    const geo = data => ({ type: 'geojson', data, tolerance: .2 });
    const drop = (source, ...layers) => { layers.forEach(id => this.map.removeLayer(id)); this.map.removeSource(source); };
    if (look.tint && !prev.tint) {
      this.map.addSource('tint', demSource());
      this.map.addLayer(tintLayer(colors), 'relief');
      this.map.addSource('caspian', geo(caspianSea(this.options.layers.land)));
      this.map.addLayer(caspianLayer(colors), 'regions');
    }
    if (!look.tint && prev.tint) { drop('tint', 'tint'); drop('caspian', 'caspian'); }
    if (look.mask && !prev.mask) {
      // 기본 레이어의 맨 위에 놓되, 다른 실험 기능이 더한 레이어는 가리지 않는다.
      const order = this.map.getLayersOrder(), above = order[order.indexOf('rivers') + 1];
      this.map.addSource('outside', geo(outside()));
      maskLayers(colors).forEach(layer => this.map.addLayer(layer, above));
    }
    if (!look.mask && prev.mask) drop('outside', 'outside', 'outside-edge');
    if (look.sky !== prev.sky) this.map.setSky(skyOf(colors, look));
    if (look.relief !== prev.relief) {
      for (const [key, value] of Object.entries(reliefPaint(colors, look))) this.map.setPaintProperty('relief', key, value);
    }
    // 지형을 다시 걸어 드레이프한 색상 텍스처를 새로 그린다. null을 거치지 않으므로 받아 둔 DEM을 다시 요청하지 않는다.
    this.map.setTerrain({ source: 'elevation', exaggeration: look.exaggeration });
    return look;
  }
  // 자료 범위 밖이 화면에 들어왔는지(범례용). 보이는 땅은 볼록한 사각형이라 네 모서리를 감싼 범위만 보면 된다.
  seesOutside() {
    const [w, s, e, n] = TERRAIN_BOUNDS, b = this.map.getBounds();
    return b.getWest() < w - .01 || b.getSouth() < s - .01 || b.getEast() > e + .01 || b.getNorth() > n + .01;
  }
  // 지금 테마의 고도 색 눈금(범례용).
  tintStops() { return TINT_STOPS[palette().dark ? 'dark' : 'light']; }

  // ── 다른 실험 기능을 위한 진입점. 쓰는 법은 spikes/13-map-stage/RESULT.md에 있다. ──
  // 자동 맞춤(장이 바뀔 때의 범위 맞춤, 화면 밖 선택으로의 이동)을 잠시 끈다. 카메라를 직접 움직이는 기능이 쓴다.
  // 이름마다 따로 세므로 여러 기능이 함께 쓸 수 있고, 모두 놓아야 풀린다. 놓는다고 카메라가 움직이지는 않는다.
  holdView(on = true, owner = 'lab') {
    if (on) this.holders.add(owner); else this.holders.delete(owner);
    return this.viewHeld;
  }
  get viewHeld() { return this.holders.size > 0; }

  // 덧그림: 실험 기능의 소스와 레이어를 기본 지도 위에 더한다. 성공하면 true.
  // 스타일이 틀렸거나 나중에 자료를 못 받으면 지형은 그대로 두고 그 덧그림만 버린 뒤 onError(error)를 부른다.
  // 같은 이름으로 다시 부르면 앞의 것을 갈아 끼운다. 무대(큰 지도)에서도 그대로 보인다.
  addOverlay(name, { sources = {}, layers = [], onError = null } = {}) {
    if (!this.loaded || this.disposed) return false;
    this.removeOverlay(name);
    const overlay = { sources: [], layers: [], onError };
    this.overlays.set(name, overlay);
    const add = (kind, id, value) => {
      const get = kind === 'sources' ? 'getSource' : 'getLayer';
      if (!id || this.map[get](id)) throw new Error(`쓸 수 없거나 이미 있는 id: ${id}`);
      this.overlayIds.set(id, name);
      if (kind === 'sources') this.map.addSource(id, value); else this.map.addLayer(value);
      if (this.guard[0]) throw this.guard[0];
      overlay[kind].push(id);
    };
    const error = this.guarded(() => {
      for (const [id, source] of Object.entries(sources)) add('sources', id, source);
      for (const layer of layers) add('layers', layer.id, layer);
    });
    if (error) this.dropOverlay(name, error);
    return !error;
  }

  // 더한 덧그림을 고친다: updateOverlay(이름, map => map.getSource(id).setData(…)). 오류가 나면 그 덧그림만 버린다.
  updateOverlay(name, change) {
    if (this.disposed || !this.overlays.has(name)) return false;
    const error = this.guarded(() => change(this.map));
    if (error) this.dropOverlay(name, error);
    return !error;
  }

  removeOverlay(name) {
    const overlay = this.overlays.get(name);
    if (!overlay) return false;
    this.overlays.delete(name);
    if (!this.disposed) this.guarded(() => {
      for (const id of [...overlay.layers].reverse()) if (this.map.getLayer(id)) this.map.removeLayer(id);
      for (const id of overlay.sources) if (this.map.getSource(id)) this.map.removeSource(id);
    });
    return true;
  }

  dropOverlay(name, error) {
    const overlay = this.overlays.get(name);
    if (!overlay) return;
    this.removeOverlay(name);
    console.warn(`[terrain] 덧그림 '${name}'을 버렸습니다(지형은 그대로).`, error?.message || error);
    overlay.onError?.(error);
  }

  // MapLibre는 틀린 스타일 값을 던지지 않고 'error' 이벤트로 알린다. fn을 하는 동안 난 첫 오류를 돌려준다.
  guarded(fn) {
    const errors = this.guard = [];
    try { fn(); } catch (error) { errors.push(error); } finally { this.guard = null; }
    return errors[0] || null;
  }

  onMapError(e) {
    if (this.guard) { this.guard.push(e?.error || new Error('지도 오류')); return; }
    const name = [e?.sourceId, e?.layer?.id].map(id => this.overlayIds.get(id)).find(Boolean);
    if (!name) { this.fail(); return; }
    // MapLibre 이벤트 처리 중에 GPU 자원을 제거하지 않는다.
    queueMicrotask(() => { if (!this.disposed) this.dropOverlay(name, e.error); });
  }

  resize() { if (!this.disposed) { this.map.resize(); this.layoutLabels(); } }
  stop() { if (!this.disposed) this.map.stop(); }
  destroy() {
    if (this.disposed) return;
    this.disposed = true;
    clearTimeout(this.timer);
    this.markers.forEach(m => m.marker.remove());
    this.contextMarkers.forEach(m => m.marker.remove());
    this.map.remove();
  }
}
