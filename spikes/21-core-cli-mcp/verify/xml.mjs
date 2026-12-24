// 올바른 XML(well-formed)인지 확인하는 작은 해석기. 검사에서만 쓴다.
// 코어가 내는 SVG 에 있는 것(요소 · 속성 · 글자 · 문자 참조)만 받고, 나머지는 모두 오류로 본다.
const NAME = /[A-Za-z_][A-Za-z0-9_.:-]*/y;
const ILLEGAL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/;
const ENTITY = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

export function parseXml(src) {
  let i = 0;
  const fail = why => { throw new Error(`XML ${i}번째 글자: ${why} …${src.slice(Math.max(0, i - 30), i + 30)}…`); };
  const name = () => { NAME.lastIndex = i; const m = NAME.exec(src); if (!m) fail('이름이 아님'); i += m[0].length; return m[0]; };
  const space = () => { const from = i; while (/\s/.test(src[i] ?? '')) i++; return i > from; };
  const decode = s => {
    if (s.includes('<')) fail("글자 안에 '<'");
    return s.replace(/&([^;&]*;?)/g, (all, body) => {
      const m = /^(?:#(\d+)|#x([0-9a-fA-F]+)|(\w+));$/.exec(body);
      if (!m) fail(`'&' 를 그대로 씀: ${all}`);
      if (m[3]) return ENTITY[m[3]] ?? fail(`모르는 참조 ${all}`);
      return String.fromCodePoint(m[1] ? Number(m[1]) : parseInt(m[2], 16));
    });
  };
  const element = () => {
    if (src[i] !== '<') fail("'<' 가 아님");
    i++;
    const node = { tag: name(), attrs: {}, children: [], text: '' };
    for (;;) {
      const gap = space();
      if (src.startsWith('/>', i)) { i += 2; return node; }
      if (src[i] === '>') { i++; break; }
      if (!gap) fail('속성 사이에 공백이 없음');
      const key = name();
      if (key in node.attrs) fail(`속성이 두 번: ${key}`);
      if (src[i] !== '=' || !/["']/.test(src[i + 1])) fail('속성 값에 따옴표가 없음');
      const end = src.indexOf(src[i + 1], i + 2);
      if (end < 0) fail('속성 값이 닫히지 않음');
      node.attrs[key] = decode(src.slice(i + 2, end));
      i = end + 1;
    }
    for (;;) {
      const lt = src.indexOf('<', i);
      if (lt < 0) fail(`<${node.tag}> 가 닫히지 않음`);
      node.text += decode(src.slice(i, lt));
      i = lt;
      if (src.startsWith('</', i)) {
        i += 2;
        if (name() !== node.tag) fail(`<${node.tag}> 와 짝이 맞지 않음`);
        space();
        if (src[i++] !== '>') fail("'>' 가 없음");
        return node;
      }
      node.children.push(element());
    }
  };
  if (ILLEGAL.test(src)) fail('XML 에 쓸 수 없는 글자');
  const root = element();
  space();
  if (i !== src.length) fail('맨 바깥 요소 뒤에 다른 내용');
  return root;
}

export const walk = (n, visit) => { visit(n); for (const c of n.children) walk(c, visit); };
export const all = (n, test) => { const out = []; walk(n, x => { if (test(x)) out.push(x); }); return out; };
