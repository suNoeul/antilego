// 본문 치수 모형의 계산: 수 읽기, 환산, 형상, 시점, 고르기. DOM·WebGL 없이 돈다.
// 모형을 처음 열 때 view.js와 함께 불러온다. 검사(lab.unit.mjs)가 이 파일을 그대로 불러 쓴다.

// --- 수 읽기 -----------------------------------------------------------------
// 개역한글은 수를 한글로 적는다("이 규빗 반", "이십 팔 규빗", "널판 스물", "십 일폭").
// 데이터에 적은 수치가 본문의 표현과 같은지 검사하려고 한글 수를 읽는다.
const SINO = { 일: 1, 이: 2, 삼: 3, 사: 4, 오: 5, 육: 6, 칠: 7, 팔: 8, 구: 9 };
const SINO_UNIT = { 십: 10, 백: 100, 천: 1000 };
const NATIVE_TENS = { 열: 10, 스물: 20, 스무: 20, 서른: 30, 마흔: 40, 쉰: 50, 예순: 60, 일흔: 70, 여든: 80, 아흔: 90 };
const NATIVE_ONES = { 하나: 1, 한: 1, 둘: 2, 두: 2, 셋: 3, 세: 3, 넷: 4, 네: 4, 다섯: 5, 여섯: 6, 일곱: 7, 여덟: 8, 아홉: 9 };
const TOKENS = [...Object.keys(NATIVE_TENS), ...Object.keys(NATIVE_ONES), ...Object.keys(SINO), ...Object.keys(SINO_UNIT), '만']
  .sort((a, b) => b.length - a.length);

// "이십 팔" → 28, "스물" → 20, "열 한" → 11, "일백 사십 사" → 144, "일만 이천" → 12000.
// 수가 아닌 글자가 섞여 있으면 NaN.
export function parseKoNumber(text) {
  const src = String(text ?? '').replace(/\s+/g, '');
  if (!src) return NaN;
  let total = 0, section = 0, cur = 0, i = 0;
  while (i < src.length) {
    const tok = TOKENS.find(t => src.startsWith(t, i));
    if (!tok) return NaN;
    i += tok.length;
    if (tok in SINO) cur = SINO[tok];
    else if (tok in SINO_UNIT) { section += (cur || 1) * SINO_UNIT[tok]; cur = 0; }
    else if (tok === '만') { total += (section + cur || 1) * 10000; section = 0; cur = 0; }
    else if (tok in NATIVE_TENS) { section += NATIVE_TENS[tok] + cur; cur = 0; }
    else cur = NATIVE_ONES[tok];
  }
  return total + section + cur;
}

// 한 뼘은 반 규빗으로 셈한다(ISBE 1915 "Span": half a cubit. 겔 43:13의 "한 뼘"과 43:17의 "반척" 참고).
export const SPANS_PER_CUBIT = 2;

// "이 규빗 반" → 2.5, "삼십 규빗" → 30, "여섯 규빗 한 뼘" → 6.5, "반 규빗" → 0.5. 읽지 못하면 NaN.
export function parseCubits(text) {
  const m = /^(.+?)\s*규빗(?:\s*(반)|\s*(.+?)\s*뼘)?$/.exec(String(text ?? '').trim());
  if (!m) return NaN;
  const whole = m[1].trim() === '반' ? 0.5 : parseKoNumber(m[1]);
  const spans = m[3] ? parseKoNumber(m[3]) : 0;
  return whole + (m[2] ? 0.5 : 0) + spans / SPANS_PER_CUBIT;
}

// "스물" → 20, "열 폭" → 10, "십 일폭" → 11, "삼층" → 3. 단위 낱말(폭·층·개)은 떼고 읽는다.
export function parseCount(text) {
  return parseKoNumber(String(text ?? '').trim().replace(/\s*(폭|층|개)$/, ''));
}

// --- 환산 --------------------------------------------------------------------
// 규빗의 길이는 하나로 정하지 않는다. 약 45cm(보통 규빗)와 약 52cm(긴 규빗) 사이의 범위로만 보여 준다.
export const CUBIT_CM = [45, 52];
export const PERSON_CM = 170;

const fmtCm = (cm, unit) => unit === 'cm' ? String(Math.round(cm))
  : unit === 'm1' ? (Math.round(cm / 10) / 10).toFixed(1) : String(Math.round(cm / 100));

// 규빗 → "약 1.1–1.3m". 1m가 안 되면 cm, 20m까지는 소수 한 자리, 그보다 크면 m 단위로 반올림한다.
export function fmtRange(cubits) {
  const lo = cubits * CUBIT_CM[0], hi = cubits * CUBIT_CM[1];
  const unit = hi < 100 ? 'cm' : hi < 2000 ? 'm1' : 'm0';
  return `약 ${fmtCm(lo, unit)}–${fmtCm(hi, unit)}${unit === 'cm' ? 'cm' : 'm'}`;
}

// 2.5 → "2.5규빗", 100 → "100규빗"
export const fmtCubits = n => `${Number.isInteger(n) ? n : String(Math.round(n * 100) / 100)}규빗`;

// --- 형상 --------------------------------------------------------------------
// 좌표: x 동(+)·서(−), y 위, z 남(+)·북(−). 단위는 규빗.
// 조각(part) 하나는 { at: [가운데 x, 바닥 y, 가운데 z], size: [x 길이, y 높이, z 길이] }.
// 크기 가운데 하나가 0이면 두께 없는 면이다(본문에 두께가 없을 때).
export function partsOf(item) {
  if (!item) return [];
  if (Array.isArray(item.parts)) return item.parts.map(p => ({ at: p.at, size: p.size, ground: !!p.ground }));
  if (item.repeat && item.at && item.size) {
    const { count, step } = item.repeat;
    return Array.from({ length: count }, (_, i) =>
      ({ at: [item.at[0] + step[0] * i, item.at[1] + step[1] * i, item.at[2] + step[2] * i], size: item.size }));
  }
  if (item.at && item.size) return [{ at: item.at, size: item.size }];
  return [];
}

// 묶음(members)을 풀어, 화면에 그릴 조각을 가진 항목들의 목록으로 만든다.
// 묶음이 제 조각도 가지면(뜰의 바닥) 그 항목 자신도 목록에 든다.
export function leavesOf(model, item) {
  if (!item) return [];
  if (!Array.isArray(item.members)) return [item];
  const own = partsOf(item).length ? [item] : [];
  return [...own, ...item.members.flatMap(id => leavesOf(model, (model.items || []).find(it => it.id === id)))];
}
export const allParts = (model, item) => leavesOf(model, item).flatMap(partsOf);

export function boundsOf(parts) {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (const p of parts) {
    const lo = [p.at[0] - p.size[0] / 2, p.at[1], p.at[2] - p.size[2] / 2];
    const hi = [p.at[0] + p.size[0] / 2, p.at[1] + p.size[1], p.at[2] + p.size[2] / 2];
    for (let i = 0; i < 3; i++) { min[i] = Math.min(min[i], lo[i]); max[i] = Math.max(max[i], hi[i]); }
  }
  return Number.isFinite(min[0]) ? { min, max } : null;
}

// 치수선을 그릴 상자: 묶음 전체(dimsOn: 'bounds')이거나 첫 조각 하나(기본).
export function dimBox(model, item) {
  const parts = allParts(model, item);
  if (!parts.length) return null;
  return boundsOf(item.dimsOn === 'bounds' ? parts.filter(p => !p.ground) : [parts[0]]);
}

// 한 장면에 함께 보이는 항목들. 따로 보는 항목(view: 'alone')은 그 항목만, 나머지는 배치 전체.
export function sceneItems(model, selectedId) {
  const sel = (model.items || []).find(it => it.id === selectedId);
  if (sel?.view === 'alone') return [sel];
  return (model.items || []).filter(it => it.view !== 'alone' && partsOf(it).length > 0);
}

// 사람 실루엣(크기 비교용). 키를 1로 둔 볼록 다각형들. x는 좌우, y는 위.
export const PERSON_SHAPE = (() => {
  const head = [];
  for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; head.push([Math.cos(a) * 0.068, 0.928 + Math.sin(a) * 0.072]); }
  return [
    head,
    [[-0.045, 0.84], [0.045, 0.84], [0.045, 0.87], [-0.045, 0.87]],                 // 목
    [[-0.15, 0.82], [0.15, 0.82], [0.105, 0.47], [-0.105, 0.47]],                  // 몸통
    [[-0.215, 0.80], [-0.16, 0.82], [-0.135, 0.47], [-0.19, 0.46]],                // 왼팔
    [[0.16, 0.82], [0.215, 0.80], [0.19, 0.46], [0.135, 0.47]],                    // 오른팔
    [[-0.105, 0.49], [-0.008, 0.49], [-0.015, 0], [-0.095, 0]],                    // 왼다리
    [[0.008, 0.49], [0.105, 0.49], [0.095, 0], [0.015, 0]],                        // 오른다리
  ];
})();

// --- 시점 --------------------------------------------------------------------
// 원근 없는 평행 투영이다. 멀리 있는 것도 같은 크기로 보여야 사람과 기물의 크기를 그대로 견줄 수 있다.
// cam: { target: [x,y,z], az(남쪽에서 동쪽으로 도는 각), el(올려다본 각), span(화면 높이에 담기는 규빗) }
export function basis(az, el) {
  const ca = Math.cos(az), sa = Math.sin(az), ce = Math.cos(el), se = Math.sin(el);
  return { r: [ca, 0, -sa], u: [-se * sa, ce, -se * ca], b: [ce * sa, se, ce * ca] };
}
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

// 점 → 화면 [x, y, 깊이]. 깊이는 클수록 보는 쪽에 가깝다.
export function project(cam, p, w, h) {
  const { r, u, b } = basis(cam.az, cam.el);
  const d = [p[0] - cam.target[0], p[1] - cam.target[1], p[2] - cam.target[2]];
  const hh = cam.span / 2, hw = hh * w / h;
  return [(dot(d, r) / hw * 0.5 + 0.5) * w, (0.5 - dot(d, u) / hh * 0.5) * h, dot(d, b)];
}

// 화면의 한 점을 지나는 시선. origin은 target을 지나는 평면 위의 점, dir은 보는 방향.
export function rayAt(cam, sx, sy, w, h) {
  const { r, u, b } = basis(cam.az, cam.el);
  const hh = cam.span / 2, hw = hh * w / h;
  const xv = (sx / w - 0.5) * 2 * hw, yv = (0.5 - sy / h) * 2 * hh;
  return {
    origin: [cam.target[0] + r[0] * xv + u[0] * yv, cam.target[1] + r[1] * xv + u[1] * yv, cam.target[2] + r[2] * xv + u[2] * yv],
    dir: [-b[0], -b[1], -b[2]],
  };
}

// 상자가 화면에 다 들어오게 하는 시점. az·el은 그대로 두고 target과 span만 정한다.
export function fitCamera(cam, box, aspect, margin = 1.15, minSpan = 0) {
  const { r, u } = basis(cam.az, cam.el);
  const c = [0, 1, 2].map(i => (box.min[i] + box.max[i]) / 2);
  let mx = 0, my = 0;
  for (const x of [box.min[0], box.max[0]]) for (const y of [box.min[1], box.max[1]]) for (const z of [box.min[2], box.max[2]]) {
    const d = [x - c[0], y - c[1], z - c[2]];
    mx = Math.max(mx, Math.abs(dot(d, r))); my = Math.max(my, Math.abs(dot(d, u)));
  }
  return { ...cam, target: c, span: Math.max(minSpan, 2 * my * margin, 2 * mx * margin / aspect) };
}

// --- 고르기 ------------------------------------------------------------------
// 시선과 상자가 만나는 자리(시선 위의 거리). 만나지 않으면 null. 평행 투영이라 음수 거리도 받는다.
export function hitBox(ray, min, max) {
  let t0 = -Infinity, t1 = Infinity;
  for (let i = 0; i < 3; i++) {
    if (Math.abs(ray.dir[i]) < 1e-9) { if (ray.origin[i] < min[i] || ray.origin[i] > max[i]) return null; continue; }
    let a = (min[i] - ray.origin[i]) / ray.dir[i], b = (max[i] - ray.origin[i]) / ray.dir[i];
    if (a > b) [a, b] = [b, a];
    t0 = Math.max(t0, a); t1 = Math.min(t1, b);
    if (t0 > t1) return null;
  }
  return t0;
}

// 누를 수 있는 상자. 두께 없는 면과 표지는 손가락으로 누를 수 있게 조금 부풀린다.
export function pickBox(item, part) {
  const [sx, sy, sz] = part.size, [x, y, z] = part.at;
  const pad = item.shape === 'marker' ? [0.6, 0.5, 0.6] : item.shape === 'pole' ? [0.5, 0, 0.5] : [0.06, 0.06, 0.06];
  const hx = Math.max(sx / 2, pad[0]), hz = Math.max(sz / 2, pad[2]);
  return { min: [x - hx, y - (sy ? 0 : pad[1] * 0.1), z - hz], max: [x + hx, y + Math.max(sy, pad[1]), z + hz] };
}

// 화면에서 누른 자리의 항목. 덩어리(상자·표지·장대)가 면보다 먼저고, 바닥이 가장 나중이다.
// 벽(면)은 속이 비쳐 보이므로, 벽 너머의 기물을 누르면 벽이 아니라 기물이 골라져야 한다.
// 다른 기물 위에 얹힌 면(on: 속죄소)은 덩어리와 같은 차례로 본다. 윗면을 누르면 얹힌 면이, 옆면을 누르면 아래 기물이 골라진다.
export function pick(items, ray) {
  let best = null;
  for (const item of items) {
    for (const part of partsOf(item)) {
      const box = pickBox(item, part), t = hitBox(ray, box.min, box.max);
      if (t === null) continue;
      const rank = part.ground ? 2 : (item.shape === 'plane' && !item.on ? 1 : 0);
      if (!best || rank < best.rank || (rank === best.rank && t < best.t)) best = { id: item.id, rank, t };
    }
  }
  return best ? best.id : null;
}
