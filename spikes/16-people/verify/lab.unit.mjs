// 인물 자료 검사 (브라우저 없음). TIPNR 원본 없이, 저장소에 있는 파일만으로 확인한다.
//   data/derived/people.ko.json  자동 연결 + 오버라이드 결과 (link_ko.py)
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const load = async path => JSON.parse(await readFile(root + path, 'utf8'));
let count = 0; const failures = [];
const check = (value, label, detail = '') => {
  count++; console.log(`${value ? 'PASS' : 'FAIL'} | ${label}`);
  if (!value) { failures.push(label); if (detail) console.log('     ' + String(detail).slice(0, 600)); }
};
// 한 자리라도 어긋나면 처음 몇 건을 보여 준다.
const none = (list, label) => check(list.length === 0, `${label} (어긋남 ${list.length}건)`, list.slice(0, 5).join(' / '));

const chapterCache = new Map();
const chapter = async (ver, key) => {
  const id = ver + '/' + key;
  if (!chapterCache.has(id)) {
    const [book, ch] = key.split('.');
    const data = await load(`web/data/${ver}/books/${book}/${ch}.json`);
    chapterCache.set(id, new Map(data.verses.map(v => [v.v, v])));
  }
  return chapterCache.get(id);
};

// ---------------------------------------------------------------- 1. 연결 결과
const NEVER = new Set(['예수', '그리스도', '여호와', '하나님']);      // policy.py 의 NEVER_MARK 와 같다
const ko = await load('data/derived/people.ko.json');
{
  const text = [], place = [], self = [], ids = [], names = [], never = [], seen = new Map();
  let total = 0;
  for (const [key, marks] of Object.entries(ko.marks)) {
    const verses = await chapter('krv', key);
    let last = null;
    for (const [v, s, e, pid] of marks) {
      total++;
      const verse = verses.get(v), at = `${key}.${v}[${s},${e}) ${pid}`;
      if (!verse || !(s >= 0 && e > s && e <= verse.text.length)) { text.push(at); continue; }
      const word = verse.text.slice(s, e);
      if (/^\s|\s$/.test(word) || !/^[가-힣 ]+$/.test(word)) text.push(`${at} "${word}"`);
      if ((verse.mentions || []).some(m => s < m.e && m.s < e)) place.push(`${at} "${word}"`);
      if (last && last[0] === v && s < last[2]) self.push(at);
      const person = ko.people[pid];
      if (!person) ids.push(at);
      else if (!person.names.some(n => n.ko === word)) names.push(`${at} "${word}"`);
      if (NEVER.has(word)) never.push(at);
      seen.set(pid, (seen.get(pid) || 0) + 1);
      last = [v, s, e];
    }
  }
  check(total === ko.meta.marks && total > 0, `표시 ${total.toLocaleString()}곳을 모두 본다`);
  none(text, '모든 표시의 위치가 그 절의 본문 글자와 맞는다');
  none(place, '지명 구간과 겹치지 않는다');
  none(self, '표시끼리 겹치지 않고 순서대로다');
  none(ids, '모든 인물 ID가 인물 자료에 있다');
  none(names, '표시한 낱말이 그 인물의 이름 표기 가운데 하나다');
  none(never, '예수·하나님의 이름에는 표시가 없다');
  none(Object.entries(ko.people).filter(([id, p]) => p.n !== (seen.get(id) || 0)).map(([id]) => id), '인물마다 표시 수가 맞는다');
}

console.log(`People unit: ${count - failures.length}/${count} PASS`);
if (failures.length) process.exitCode = 1;
