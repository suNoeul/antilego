// 배포 데이터(web/data/<역본>)에서 절 본문과 지명 위치를 읽는다. 표시 위치는 이 본문 글자를 기준으로 센다.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './usfx.mjs';

export function loadIndex() {
  return JSON.parse(readFileSync(join(ROOT, 'web/data/index.json'), 'utf8'));
}

// Map("Gen.6.15" → { book, ch, v, text, mentions:[{s,e,p}] }), 성경 순서대로 들어 있다.
export function loadVersion(ver) {
  const out = new Map();
  for (const b of loadIndex().books) {
    for (let ch = 1; ch <= b.chapters; ch++) {
      let data;
      try { data = JSON.parse(readFileSync(join(ROOT, 'web/data', ver, 'books', b.id, `${ch}.json`), 'utf8')); }
      catch { continue; }
      for (const v of data.verses) out.set(`${b.id}.${ch}.${v.v}`, { book: b.id, ch, v: v.v, text: v.text, mentions: v.mentions || [] });
    }
  }
  return out;
}

export function koRef(index, ref) {
  const [b, c, v] = ref.split('.');
  const book = index.books.find(x => x.id === b);
  return `${book?.abbr || b} ${c}:${v}`;
}
