// 웹의 색과 글자 모양을 web/styles.css 에서 읽어 실제 값으로 바꾼다.
// 독립 SVG 에는 CSS 변수가 없으므로, 밝은 화면(:root)과 어두운 화면([data-theme="dark"])의
// 값을 여기서 풀어 넣는다. 값을 베껴 적지 않고 매번 파일에서 읽는다 — 웹의 색이 바뀌면 따라간다.

// --- 아주 작은 CSS 읽기: 맨 바깥 규칙만. @media 같은 묶음 안은 보지 않는다. ---
function stripComments(css) {
  let out = '', i = 0;
  while (i < css.length) {
    const c = css[i];
    if (c === '"' || c === "'") {                    // 문자열은 통째로 넘긴다
      let j = i + 1;
      while (j < css.length && css[j] !== c) j += css[j] === '\\' ? 2 : 1;
      out += css.slice(i, j + 1); i = j + 1;
    } else if (c === '/' && css[i + 1] === '*') {
      const j = css.indexOf('*/', i + 2);
      i = j < 0 ? css.length : j + 2;
      out += ' ';
    } else { out += c; i++; }
  }
  return out;
}

// 괄호와 문자열 밖의 구분 글자에서만 나눈다.
function splitTop(text, sep) {
  const parts = [];
  let depth = 0, quote = '', start = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quote) { if (c === '\\') i++; else if (c === quote) quote = ''; continue; }
    if (c === '"' || c === "'") quote = c;
    else if (c === '(') depth++;
    else if (c === ')') depth--;
    else if (c === sep && depth === 0) { parts.push(text.slice(start, i)); start = i + 1; }
  }
  parts.push(text.slice(start));
  return parts;
}

export function parseCssRules(cssText) {
  const css = stripComments(String(cssText));
  const rules = [];
  let i = 0;
  while (i < css.length) {
    const open = css.indexOf('{', i);
    if (open < 0) break;
    const semi = css.indexOf(';', i);
    if (semi >= 0 && semi < open && css.slice(i, semi).trim().startsWith('@')) { i = semi + 1; continue; }  // @import …;
    const prelude = css.slice(i, open).trim();
    let depth = 1, j = open + 1, quote = '';
    for (; j < css.length && depth > 0; j++) {
      const c = css[j];
      if (quote) { if (c === '\\') j++; else if (c === quote) quote = ''; continue; }
      if (c === '"' || c === "'") quote = c;
      else if (c === '{') depth++;
      else if (c === '}') depth--;
    }
    const body = css.slice(open + 1, j - 1);
    i = j;
    if (prelude.startsWith('@')) continue;           // @media · @keyframes 등은 기본값이 아니다
    const decls = {};
    for (const part of splitTop(body, ';')) {
      const colon = part.indexOf(':');
      if (colon < 0) continue;
      const name = part.slice(0, colon).trim(), value = part.slice(colon + 1).trim();
      if (name && value) decls[name] = value;
    }
    rules.push({ selectors: splitTop(prelude, ',').map(s => s.trim().replace(/\s+/g, ' ')), decls });
  }
  return rules;
}

// var(--이름) · var(--이름, 대신값) 을 실제 값으로 바꾼다. 모르는 변수는 그대로 두지 않고 오류를 낸다.
export function resolveVars(value, vars, depth = 0) {
  if (typeof value !== 'string' || !value.includes('var(')) return value;
  if (depth > 8) throw new Error('CSS 변수가 서로를 가리킵니다: ' + value);
  let out = '', i = 0;
  while (i < value.length) {
    const at = value.indexOf('var(', i);
    if (at < 0) { out += value.slice(i); break; }
    out += value.slice(i, at);
    let d = 1, j = at + 4;
    for (; j < value.length && d > 0; j++) { if (value[j] === '(') d++; else if (value[j] === ')') d--; }
    const [name, ...rest] = splitTop(value.slice(at + 4, j - 1), ',');
    const key = name.trim(), fallback = rest.join(',').trim();
    if (Object.hasOwn(vars, key)) out += resolveVars(vars[key], vars, depth + 1);
    else if (fallback) out += resolveVars(fallback, vars, depth + 1);
    else throw new Error('web/styles.css 에 없는 CSS 변수입니다: ' + key);
    i = j;
  }
  return out;
}

// rgba(…) · rgb(…) · #rgb(a) · #rrggbb(aa) → { color:'#rrggbb', opacity:0–1 }. 색이 아니면 null.
// SVG 1.1 의 fill · stroke 는 rgba() 를 받지 않으므로(브라우저 밖의 도구가 못 읽는다)
// 불투명도는 fill-opacity · stroke-opacity 로 따로 적는다.
export function parseColor(value) {
  const v = String(value).trim().toLowerCase();
  const hex = n => Math.round(Math.max(0, Math.min(255, n))).toString(16).padStart(2, '0');
  let m = /^#([0-9a-f]{3,8})$/.exec(v);
  if (m) {
    let h = m[1];
    if (h.length === 3 || h.length === 4) h = [...h].map(c => c + c).join('');
    if (h.length !== 6 && h.length !== 8) return null;
    return { color: '#' + h.slice(0, 6), opacity: h.length === 8 ? parseInt(h.slice(6), 16) / 255 : 1 };
  }
  m = /^rgba?\(\s*([\d.]+)\s*[, ]\s*([\d.]+)\s*[, ]\s*([\d.]+)\s*(?:[,/]\s*([\d.]+%?)\s*)?\)$/.exec(v);
  if (m) {
    const a = m[4] == null ? 1 : m[4].endsWith('%') ? parseFloat(m[4]) / 100 : parseFloat(m[4]);
    if (![m[1], m[2], m[3]].every(n => Number.isFinite(parseFloat(n))) || !Number.isFinite(a)) return null;
    return { color: '#' + hex(+m[1]) + hex(+m[2]) + hex(+m[3]), opacity: Math.max(0, Math.min(1, a)) };
  }
  return null;
}

// `font: 400 14px/20px "A", "B", serif` 꼴만 읽는다 (웹의 .context-label 이 쓰는 꼴).
export function parseFontShorthand(font) {
  const m = /^(?:(normal|bold|[1-9]00)\s+)?(\d*\.?\d+)px(?:\s*\/\s*[^\s,]+)?\s+(.+)$/.exec(String(font).trim());
  if (!m) return null;
  return { weight: m[1] === 'normal' || !m[1] ? '400' : m[1] === 'bold' ? '700' : m[1], size: m[2], family: m[3].trim() };
}

export const THEMES = ['light', 'dark'];
const DARK_SELECTOR = /^\[data-theme=(["']?)dark\1\]$/;

// styles.css 본문 → { light: {변수}, dark: {변수}, contextLabel: {…}, eraBadge: {…} }
export function readThemes(cssText) {
  const rules = parseCssRules(cssText);
  const light = {}, darkOnly = {};
  for (const r of rules) {
    if (r.selectors.includes(':root')) for (const k in r.decls) if (k.startsWith('--')) light[k] = r.decls[k];
    if (r.selectors.some(s => DARK_SELECTOR.test(s))) for (const k in r.decls) if (k.startsWith('--')) darkOnly[k] = r.decls[k];
  }
  if (!Object.keys(light).length) throw new Error('web/styles.css 에서 :root 의 색 변수를 찾지 못했습니다');
  if (!Object.keys(darkOnly).length) throw new Error('web/styles.css 에서 [data-theme="dark"] 의 색 변수를 찾지 못했습니다');
  const merged = name => Object.assign({}, ...rules.filter(r => r.selectors.includes(name)).map(r => r.decls));
  return { light, dark: { ...light, ...darkOnly }, contextLabel: merged('.context-label'), eraBadge: merged('.era-badge') };
}

// 한 화면(밝음 · 어두움)의 값 묶음.
export function themeOf(themes, name) {
  if (!THEMES.includes(name)) throw new Error('theme 은 light 또는 dark 입니다: ' + name);
  const vars = themes[name];
  const value = v => resolveVars(v, vars);
  const color = cssVar => value(`var(${cssVar})`);

  // 배경 이름(.context-label)은 웹에서 CSS 로 모양을 받는 유일한 지도 요소다.
  const cl = themes.contextLabel;
  const font = parseFontShorthand(value(cl.font || ''));
  if (!font || !cl.fill) throw new Error('web/styles.css 의 .context-label 규칙을 읽지 못했습니다 (font · fill)');
  const contextLabel = {
    fill: value(cl.fill),
    'font-family': font.family.replace(/"/g, "'"),
    'font-size': font.size,
    'font-weight': font.weight,
  };
  if (cl['letter-spacing']) contextLabel['letter-spacing'] = value(cl['letter-spacing']);
  if (cl['text-shadow']) contextLabel.style = 'text-shadow:' + value(cl['text-shadow']);

  return { name, vars, value, color, contextLabel };
}
