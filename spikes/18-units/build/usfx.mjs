// eBible.org USFX(KJV · BSB)를 절 단위로 읽는다. Spike 08의 versions.py(parse_usfx)와 같은 규칙으로
// 본문을 만들고(그래서 web/data/<역본>의 본문과 글자 위치가 같다), 거기에 더해
// 낱말마다 붙은 Strong 번호(<w s="H0520">), KJV의 보충어(<add>), 각주(<f>)의 위치를 함께 돌려준다.
// 원본은 data/raw/ 에 있고 git에 넣지 않는다. 받는 방법: bash spikes/08-versions/fetch_versions.sh
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

export const ROOT = fileURLToPath(new URL('../../../', import.meta.url));
export const RAW = { kjv: join(ROOT, 'data/raw/kjv/eng-kjv2006_usfx.xml'), bsb: join(ROOT, 'data/raw/bsb/engbsb_usfx.xml') };

const USFM = ('GEN EXO LEV NUM DEU JOS JDG RUT 1SA 2SA 1KI 2KI 1CH 2CH EZR NEH EST JOB PSA PRO ' +
  'ECC SNG ISA JER LAM EZK DAN HOS JOL AMO OBA JON MIC NAM HAB ZEP HAG ZEC MAL MAT ' +
  'MRK LUK JHN ACT ROM 1CO 2CO GAL EPH PHP COL 1TH 2TH 1TI 2TI TIT PHM HEB JAS 1PE ' +
  '2PE 1JN 2JN 3JN JUD REV').split(' ');
const OSIS = ['Gen', 'Exod', 'Lev', 'Num', 'Deut', 'Josh', 'Judg', 'Ruth', '1Sam', '2Sam',
  '1Kgs', '2Kgs', '1Chr', '2Chr', 'Ezra', 'Neh', 'Esth', 'Job', 'Ps', 'Prov',
  'Eccl', 'Song', 'Isa', 'Jer', 'Lam', 'Ezek', 'Dan', 'Hos', 'Joel', 'Amos',
  'Obad', 'Jonah', 'Mic', 'Nah', 'Hab', 'Zeph', 'Hag', 'Zech', 'Mal',
  'Matt', 'Mark', 'Luke', 'John', 'Acts', 'Rom', '1Cor', '2Cor', 'Gal', 'Eph',
  'Phil', 'Col', '1Thess', '2Thess', '1Tim', '2Tim', 'Titus', 'Phlm', 'Heb',
  'Jas', '1Pet', '2Pet', '1John', '2John', '3John', 'Jude', 'Rev'];
export const USFM2OSIS = Object.fromEntries(USFM.map((u, i) => [u, OSIS[i]]));
export const BOOK_ORDER = OSIS;

const DROP = new Set(['f', 'x', 'fig', 'ide', 'rem', 'note', 'va', 'vp', 'cp']);
const HEADINGS = new Set(['s', 'ms', 'mt', 'mte', 'd', 'toc', 'h', 'id', 'cl', 'r', 'sp',
  'imt', 'is', 'iot', 'io', 'ip', 'ie', 'periph']);
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const decode = s => s.replace(/&(#x[0-9a-fA-F]+|#\d+|\w+);/g, (m, k) =>
  k[0] === '#' ? String.fromCodePoint(k[1] === 'x' ? parseInt(k.slice(2), 16) : parseInt(k.slice(1), 10)) : (ENT[k] ?? m));

// 돌려주는 값: Map(osisRef → { text, words: [{ s, e, strong, word }], adds: [{ s, e }], notes: [{ at, text }] })
// s·e 는 정리된 본문(text) 기준의 글자 위치다.
export function parseUsfx(path) {
  const xml = readFileSync(path, 'utf8');
  const out = new Map();
  let book = null, ch = null, cur = null;          // cur: { ref, raw, words, adds, notes }
  const open = [];                                  // 열려 있는 요소: { tag, at(raw 길이), strong }
  let dropDepth = 0, dropTag = null, noteBuf = null;
  const close = () => {
    if (!cur) return;
    const prev = out.get(cur.ref);
    if (prev) {                                     // 같은 절이 다시 열리면 이어 붙인다(versions.py 와 같다)
      const off = prev.raw.length;
      prev.raw += cur.raw;
      for (const k of ['words', 'adds']) for (const x of cur[k]) prev[k].push({ ...x, s: x.s + off, e: x.e + off });
      for (const x of cur.notes) prev.notes.push({ ...x, at: x.at + off });
    } else out.set(cur.ref, cur);
    cur = null;
  };
  const re = /<(\/?)([A-Za-z][\w-]*)((?:\s+[\w:-]+="[^"]*")*)\s*(\/?)>/g;
  let last = 0, m;
  const text = t => {
    if (!t) return;
    if (dropDepth) { if (noteBuf) noteBuf.push(decode(t)); return; }
    if (cur) cur.raw += decode(t);
  };
  while ((m = re.exec(xml))) {
    text(xml.slice(last, m.index));
    last = re.lastIndex;
    const [, closing, tag, attrs, selfClose] = m;
    const attr = name => (new RegExp(`\\s${name}="([^"]*)"`).exec(attrs) || [])[1];
    if (dropDepth) {
      if (!selfClose) {
        if (!closing && tag === dropTag) dropDepth++;
        else if (closing && tag === dropTag && --dropDepth === 0) {
          if (noteBuf && cur) cur.notes.push({ at: cur.raw.length, text: noteBuf.join('').replace(/\s+/g, ' ').trim() });
          noteBuf = null; dropTag = null;
        }
        // 각주 안의 참조 번호(<fr>)는 버린다
        if (noteBuf && tag === 'fr') { if (!closing) noteBuf.mark = noteBuf.length; else noteBuf.length = noteBuf.mark; }
      }
      continue;
    }
    if (closing) {
      const top = open.pop();
      if (cur && top && top.tag === tag && top.ref === cur.ref) {
        if (tag === 'w' && top.strong) cur.words.push({ s: top.at, e: cur.raw.length, strong: top.strong });
        if (tag === 'add') cur.adds.push({ s: top.at, e: cur.raw.length });
      }
      continue;
    }
    if (DROP.has(tag)) {
      if (!selfClose) { dropDepth = 1; dropTag = tag; noteBuf = tag === 'f' ? [] : null; }
      continue;
    }
    if (tag === 'book') { close(); book = USFM2OSIS[attr('id')] || null; ch = null; }
    else if (tag === 'c') { close(); ch = attr('id'); }
    else if (tag === 'v') {
      close();
      const bcv = attr('bcv');
      let ref = null;
      if (bcv) { const [b, c, v] = bcv.split('.'); ref = `${USFM2OSIS[b] || b}.${parseInt(c, 10)}.${v}`; }
      else if (book && ch) ref = `${book}.${parseInt(ch, 10)}.${attr('id')}`;
      if (ref) cur = { ref, raw: '', words: [], adds: [], notes: [] };
    } else if (tag === 've') close();
    else if (HEADINGS.has(tag)) close();
    if (!selfClose) open.push({ tag, at: cur ? cur.raw.length : 0, ref: cur?.ref, strong: tag === 'w' ? attr('s') : null });
  }
  close();
  // 공백 정리(¶ 제거, 공백 접기, 양끝 자르기)와 함께 위치를 옮긴다.
  const result = new Map();
  for (const [ref, v] of out) {
    const raw = v.raw.replace(/¶/g, ' ');
    const map = new Int32Array(raw.length + 1);
    let text = '', prevSpace = true;                // 앞쪽 공백은 버린다
    for (let i = 0; i < raw.length; i++) {
      map[i] = text.length;
      const c = raw[i];
      if (/\s/.test(c)) { if (!prevSpace) { text += ' '; prevSpace = true; } }
      else { text += c; prevSpace = false; }
    }
    map[raw.length] = text.length;
    if (text.endsWith(' ')) text = text.slice(0, -1);
    const clamp = n => Math.min(n, text.length);
    const span = x => {
      let s = clamp(map[x.s]), e = clamp(map[x.e]);
      while (s < e && text[s] === ' ') s++;
      while (e > s && text[e - 1] === ' ') e--;
      return { s, e };
    };
    result.set(ref, {
      text,
      words: v.words.map(w => ({ ...span(w), strong: w.strong })).filter(w => w.e > w.s).map(w => ({ ...w, word: text.slice(w.s, w.e) })),
      adds: v.adds.map(span).filter(a => a.e > a.s),
      notes: v.notes.map(n => ({ at: clamp(map[n.at]), text: n.text })),
    });
  }
  return result;
}
