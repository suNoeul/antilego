// 화면 없이 web/map.js 의 renderScene 을 돌리기 위한 최소한의 SVG 요소 흉내와,
// 그 결과를 독립 SVG 문자열로 내보내는 도구. Node 내장 기능만 쓴다.
//
// renderScene 이 쓰는 DOM 은 이것뿐이다: document.createElementNS, setAttribute, append,
// textContent, 그리고 크기를 재는 clientWidth · clientHeight. 그 밖의 DOM 은 흉내 내지 않는다.
// 웹 쪽이 다른 DOM 을 쓰기 시작하면 여기서 조용히 넘어가지 않고 오류가 나야 한다.

export const SVG_NS = 'http://www.w3.org/2000/svg';

export class SvgNode {
  constructor(tag) {
    this.tag = tag;
    this.attrs = new Map();   // 넣은 순서를 지킨다 (브라우저의 속성 순서와 같다)
    this.children = [];
    this.text = '';           // 자식 요소 앞의 글자
  }
  setAttribute(name, value) { this.attrs.set(String(name), String(value)); }
  getAttribute(name) { return this.attrs.has(name) ? this.attrs.get(name) : null; }
  removeAttribute(name) { this.attrs.delete(name); }
  append(...nodes) {
    for (const n of nodes) {
      if (!(n instanceof SvgNode)) throw new TypeError('SvgNode.append: 요소만 붙일 수 있습니다');
      this.children.push(n);
    }
  }
  set textContent(v) { this.children = []; this.text = v == null ? '' : String(v); }
  get textContent() { return this.text + this.children.map(c => c.textContent).join(''); }
}

// 요소 하나를 간단히 만든다 (코어가 덧붙이는 제목 · 출처 줄 등에 쓴다).
export function node(tag, attrs = {}, text) {
  const n = new SvgNode(tag);
  for (const k in attrs) if (attrs[k] != null) n.setAttribute(k, attrs[k]);
  if (text != null) n.textContent = text;
  return n;
}

// renderScene 은 전역 document.createElementNS 를 부른다. 부르는 동안에만 빌려주고 되돌린다.
export function withSvgDocument(fn) {
  const had = 'document' in globalThis, before = globalThis.document;
  globalThis.document = { createElementNS: (_ns, tag) => new SvgNode(tag) };
  try { return fn(); }
  finally { if (had) globalThis.document = before; else delete globalThis.document; }
}

// --- XML 로 내보내기 ---
// XML 1.0 에 쓸 수 없는 글자(제어 문자, 짝 없는 서러게이트)는 뺀다.
const ILLEGAL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]|[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g;
export const escapeText = s => String(s).replace(ILLEGAL, '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
export const escapeAttr = s => escapeText(s).replace(/"/g, '&quot;')
  .replace(/\t/g, '&#9;').replace(/\n/g, '&#10;').replace(/\r/g, '&#13;');

// resolve(값) 은 속성 값을 내보내기 직전에 바꾼다 (CSS 변수 → 실제 색).
export function serialize(n, resolve = v => v, depth = 0) {
  let out = '<' + n.tag;
  for (const [k, v] of n.attrs) out += ` ${k}="${escapeAttr(resolve(v))}"`;
  if (!n.text && !n.children.length) return out + '/>';
  out += '>' + escapeText(n.text);
  // 맨 바깥 요소의 자식만 줄을 나눈다. 글자 요소 안에는 공백을 넣지 않는다.
  const gap = depth === 0 && n.children.length ? '\n' : '';
  for (const c of n.children) out += gap + serialize(c, resolve, depth + 1);
  return out + gap + `</${n.tag}>`;
}

// 검사와 대조에 쓰는 평범한 객체 꼴.
export function toPlain(n) {
  return { tag: n.tag, attrs: Object.fromEntries(n.attrs), text: n.text, children: n.children.map(toPlain) };
}

// ---------------------------------------------------------------------------
// 지형 경로 다듬기
//
// 웹은 지형 전체(동경 8–50°, 북위 24–43°)를 매번 그리고 화면 밖은 SVG 가 잘라낸다.
// 파일로 내보내면 그 좌표가 전부 남아 한 장에 200–290 KB 가 된다. 그래서
//   1) 화면(여백 포함) 밖을 잘라내고, 2) 좌표를 짧게 적는다(상대 좌표).
// 화면에 보이는 그림은 달라지지 않는다. tolerance(px)를 주면 그보다 작은 굴곡도 덜어내고,
// grid(px)를 주면 남은 점을 그 간격의 눈금에 맞춰 숫자를 짧게 만든다(둘 다 근사).
// ---------------------------------------------------------------------------

export const TRIM_MARGIN = 8;   // 화면 밖으로 이만큼은 남긴다. 선 굵기(≤1px)가 잘린 자리에 보이지 않게.

// geoPath(web/map.js)가 내는 "M x yL x y…Z" 꼴만 읽는다. 다른 꼴이면 null.
export function parsePath(d) {
  if (typeof d !== 'string' || !/^[MLZ0-9eE.+\- ]*$/.test(d)) return null;
  const subs = [];
  for (const chunk of d.split('M')) {
    if (!chunk) continue;
    const closed = chunk.endsWith('Z');
    const body = closed ? chunk.slice(0, -1) : chunk;
    if (body.includes('Z')) return null;
    const pts = [];
    for (const pair of body.split('L')) {
      const sp = pair.indexOf(' ');
      if (sp <= 0) return null;
      const x = Number(pair.slice(0, sp)), y = Number(pair.slice(sp + 1));
      if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
      pts.push([x, y]);
    }
    subs.push({ pts, closed });
  }
  return subs;
}

// 닫힌 고리를 사각형으로 자른다 (Sutherland–Hodgman). 사각형 안쪽 점에서 본 감김수는
// 달라지지 않으므로, 채움 규칙(nonzero · evenodd)과 구멍이 있어도 안쪽 그림은 같다.
export function clipRing(pts, x0, y0, x1, y1) {
  const edges = [
    [p => p[0] >= x0, (a, b) => [x0, a[1] + (b[1] - a[1]) * (x0 - a[0]) / (b[0] - a[0])]],
    [p => p[0] <= x1, (a, b) => [x1, a[1] + (b[1] - a[1]) * (x1 - a[0]) / (b[0] - a[0])]],
    [p => p[1] >= y0, (a, b) => [a[0] + (b[0] - a[0]) * (y0 - a[1]) / (b[1] - a[1]), y0]],
    [p => p[1] <= y1, (a, b) => [a[0] + (b[0] - a[0]) * (y1 - a[1]) / (b[1] - a[1]), y1]],
  ];
  let out = pts;
  for (const [inside, cut] of edges) {
    const inp = out;
    out = [];
    for (let i = 0; i < inp.length; i++) {
      const a = inp[i], b = inp[(i + 1) % inp.length], ia = inside(a), ib = inside(b);
      if (ia) { out.push(a); if (!ib) out.push(cut(a, b)); }
      else if (ib) out.push(cut(a, b));
    }
    if (!out.length) break;
  }
  return out;
}

// 열린 선을 사각형으로 자른다 (Liang–Barsky). 보이는 토막들을 돌려준다.
export function clipLine(pts, x0, y0, x1, y1) {
  const runs = [];
  let cur = null;
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[i], b = pts[i + 1], dx = b[0] - a[0], dy = b[1] - a[1];
    let t0 = 0, t1 = 1, visible = true;
    for (const [p, q] of [[-dx, a[0] - x0], [dx, x1 - a[0]], [-dy, a[1] - y0], [dy, y1 - a[1]]]) {
      if (p === 0) { if (q < 0) { visible = false; break; } continue; }
      const r = q / p;
      if (p < 0) { if (r > t1) { visible = false; break; } if (r > t0) t0 = r; }
      else { if (r < t0) { visible = false; break; } if (r < t1) t1 = r; }
    }
    if (!visible) { cur = null; continue; }
    const A = t0 > 0 ? [a[0] + dx * t0, a[1] + dy * t0] : a;
    const B = t1 < 1 ? [a[0] + dx * t1, a[1] + dy * t1] : b;
    if (cur && t0 === 0) cur.push(B);
    else { cur = [A, B]; runs.push(cur); }
    if (t1 < 1) cur = null;
  }
  return runs;
}

// Douglas–Peucker. 열린 선의 양 끝은 남긴다. 되부름 대신 더미를 쓴다(점이 수만 개일 수 있다).
export function simplifyLine(pts, tol) {
  if (pts.length < 3 || !(tol > 0)) return pts;
  const keep = new Uint8Array(pts.length), t2 = tol * tol, stack = [[0, pts.length - 1]];
  keep[0] = keep[pts.length - 1] = 1;
  while (stack.length) {
    const [s, e] = stack.pop();
    const ax = pts[s][0], ay = pts[s][1], dx = pts[e][0] - ax, dy = pts[e][1] - ay, len2 = dx * dx + dy * dy;
    let best = -1, far = t2;
    for (let i = s + 1; i < e; i++) {
      const px = pts[i][0] - ax, py = pts[i][1] - ay;
      const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, (px * dx + py * dy) / len2));
      const d = (px - t * dx) ** 2 + (py - t * dy) ** 2;
      if (d > far) { far = d; best = i; }
    }
    if (best >= 0) { keep[best] = 1; stack.push([s, best], [best, e]); }
  }
  return pts.filter((_, i) => keep[i]);
}
// 닫힌 고리는 첫 점과 거기서 가장 먼 점에서 둘로 나눠 각각 줄인다.
export function simplifyRing(pts, tol) {
  if (pts.length < 5 || !(tol > 0)) return pts;
  let far = 0, fd = -1;
  for (let i = 1; i < pts.length; i++) {
    const d = (pts[i][0] - pts[0][0]) ** 2 + (pts[i][1] - pts[0][1]) ** 2;
    if (d > fd) { fd = d; far = i; }
  }
  const a = simplifyLine(pts.slice(0, far + 1), tol), b = simplifyLine([...pts.slice(far), pts[0]], tol);
  return [...a.slice(0, -1), ...b.slice(0, -1)];
}

// 좌표는 1/100 px 정수로 다룬다. 웹의 좌표(1/10 px)는 그대로이고, 잘린 자리에 새로 생긴 점만
// 1/100 px 까지 적는다(화면 안쪽 변의 기울기가 달라지지 않게).
const snap = grid => { const step = Math.round(grid * 100); return v => Math.round(v * 100 / step) * step; };
const unitText = n => {
  const a = Math.abs(n), i = Math.trunc(a / 100), f = a % 100;
  const frac = f === 0 ? '' : '.' + (f % 10 === 0 ? String(f / 10) : String(f).padStart(2, '0'));
  return (n < 0 ? '-' : '') + (frac ? (i ? String(i) : '') + frac : String(i));
};
// 숫자 사이의 빈칸은 다음 숫자가 '-' 로 시작하면 생략한다.
const joinNumbers = list => list.reduce((s, t, i) => s + (i && t[0] !== '-' ? ' ' : '') + t, '');

function dedupe(units, closed) {
  const out = [];
  for (const p of units) {
    const last = out[out.length - 1];
    if (!last || last[0] !== p[0] || last[1] !== p[1]) out.push(p);
  }
  if (closed && out.length > 1 && out[0][0] === out[out.length - 1][0] && out[0][1] === out[out.length - 1][1]) out.pop();
  return out;
}

// 하위 경로 하나를 "M x y l dx dy … z" 로 적는다. 좌표 차이는 정수끼리 빼므로 오차가 쌓이지 않는다.
function encodeSub(units, closed) {
  const nums = [];
  for (let i = 1; i < units.length; i++) nums.push(unitText(units[i][0] - units[i - 1][0]), unitText(units[i][1] - units[i - 1][1]));
  return 'M' + joinNumbers([unitText(units[0][0]), unitText(units[0][1])])
    + (nums.length ? 'l' + joinNumbers(nums) : '') + (closed ? 'z' : '');
}

// 경로 하나를 다듬는다. { W, H } 를 주지 않으면(clip=false) 자르지 않고 짧게만 적는다.
// 돌려주는 값은 새 d. 남는 것이 없으면 ''. 읽을 수 없는 경로는 null (그대로 두라는 뜻).
export function trimPath(d, { W, H, filled, clip = true, tolerance = 0, grid = .01, margin = TRIM_MARGIN } = {}) {
  const toUnit = snap(grid);
  const subs = parsePath(d);
  if (!subs) return null;
  const x0 = -margin, y0 = -margin, x1 = W + margin, y1 = H + margin;
  const outside = p => p[0] < x0 || p[0] > x1 || p[1] < y0 || p[1] > y1;
  let out = '';
  for (const sub of subs) {
    if (filled) {
      let ring = sub.pts;
      if (clip && ring.some(outside)) ring = clipRing(ring, x0, y0, x1, y1);
      if (ring.length < 3) continue;
      let units = dedupe(simplifyRing(ring, tolerance).map(p => [toUnit(p[0]), toUnit(p[1])]), true);
      if (units.length < 3) {
        if (!(tolerance > 0)) continue;              // 넓이가 없는 고리. 원래도 보이지 않는다.
        // 굴곡을 덜어내다 점으로 줄어든 작은 섬 · 호수. 웹에서는 선 굵기만 한 점으로 보이므로 점으로 남긴다.
        const xs = ring.map(p => p[0]), ys = ring.map(p => p[1]);
        const a = [toUnit(Math.min(...xs)), toUnit(Math.min(...ys))], b = [toUnit(Math.max(...xs)), toUnit(Math.max(...ys))];
        units = a[0] === b[0] && a[1] === b[1] ? [a, a] : [a, b];
      }
      out += encodeSub(units, true);
    } else {
      const runs = clip ? clipLine(sub.pts, x0, y0, x1, y1) : [sub.pts];
      for (const run of runs) {
        const units = dedupe(simplifyLine(run, tolerance).map(p => [toUnit(p[0]), toUnit(p[1])]), false);
        out += encodeSub(units.length > 1 ? units : [units[0], units[0]], false);   // 길이 0 인 선도 점으로 남는다
      }
    }
  }
  return out;
}

// 맨 바깥 요소 아래의 경로를 모두 다듬는다. 점선(시대 영역)은 자르면 점선의 시작 자리가
// 달라지므로 자르지도 덜어내지도 않고 짧게만 적는다. 다듬은 경로 수와 지운 경로 수를 돌려준다.
export function trimPaths(root, W, H, { tolerance = 0, grid = .01, margin = TRIM_MARGIN } = {}) {
  const stat = { paths: 0, removed: 0, before: 0, after: 0 };
  root.children = root.children.filter(c => {
    if (c.tag !== 'path' || !c.attrs.has('d')) return true;
    const d = c.attrs.get('d'), dashed = c.attrs.has('stroke-dasharray');
    const next = trimPath(d, { W, H, margin, filled: c.attrs.get('fill') !== 'none',
      clip: !dashed, tolerance: dashed ? 0 : tolerance, grid });
    if (next == null) return true;
    stat.paths++; stat.before += d.length; stat.after += next.length;
    if (!next) { stat.removed++; return false; }
    c.attrs.set('d', next);
    return true;
  });
  return stat;
}
