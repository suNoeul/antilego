// 인물 자료 검사 (브라우저 없음). TIPNR 원본 없이, 저장소에 있는 파일만으로 확인한다.
//   data/derived/people.ko.json            자동 연결 + 오버라이드 결과 (link_ko.py)
//   data/derived/people.ko.overrides.json  본문을 읽고 고친 것. 항목마다 근거 구절이 있다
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

// ---------------------------------------------------------------- 2. 오버라이드 원장
{
  const ov = await load('data/derived/people.ko.overrides.json');
  const krv = new Map();                       // 'Judg.6.11' -> 절 본문
  const verseText = async ref => {
    if (!krv.has(ref)) {
      const cut = ref.lastIndexOf('.'), verse = (await chapter('krv', ref.slice(0, cut))).get(+ref.slice(cut + 1));
      krv.set(ref, verse ? verse.text : null);
    }
    return krv.get(ref);
  };
  const KINDS = ['names', 'scopes', 'verses', 'parents'], bad = [], quote = [];
  for (const kind of KINDS) for (const item of ov[kind]) {
    const at = `${kind} ${item.id || item.ref} ${item.ko || ''}`;
    if (!item.note || !Array.isArray(item.evidence) || !item.evidence.length) { bad.push(at); continue; }
    for (const line of item.evidence) {        // '절 인용문' — 인용문이 그 절의 본문에 그대로 있어야 한다
      const [, ref, words] = /^(\S+) …?(.+?)…?$/.exec(line) || [];
      const text = ref && await verseText(ref);
      if (!text || !text.includes(words)) quote.push(`${at}: ${line}`);
    }
  }
  none(bad, '오버라이드 항목마다 이유와 근거 구절이 있다');
  none(quote, '근거 인용문이 그 절의 본문과 같다');
  check(KINDS.every(k => ko.meta.overrides[k] === ov[k].length), '연결 결과가 지금의 오버라이드로 만든 것이다',
    JSON.stringify(ko.meta.overrides));

  const surfaces = new Map();                  // 인물 -> 표시된 표기
  let supplied = 0;
  for (const [key, marks] of Object.entries(ko.marks)) {
    const verses = await chapter('krv', key);
    for (const [v, s, e, pid, plus] of marks) {
      if (plus) supplied++;
      if (!surfaces.has(pid)) surfaces.set(pid, new Map());
      const words = surfaces.get(pid), word = verses.get(v).text.slice(s, e);
      if (!words.has(word)) words.set(word, []);
      words.get(word).push(`${key}.${v}`);
    }
  }
  check(supplied === ko.meta.supplied, `번역이 보탠 이름 ${supplied}곳에 꼬리표가 있다`);
  none(ov.names.filter(x => x.cat === 'suppress' && x.ko && !x.en && surfaces.get(x.id)?.has(x.ko))
    .map(x => `${x.id} ${x.ko}`), '보여주지 않기로 한 이름에는 표시가 없다');
  none(ov.names.filter(x => x.cat !== 'suppress' && surfaces.has(x.id)
    && ![...surfaces.get(x.id).keys()].some(w => w === x.ko || w.split(' ').includes(x.ko)))   // '바요나 시몬' 처럼 이어 붙인 표시도 있다
    .map(x => `${x.id} ${x.ko}`), '더하거나 고친 이름은 실제로 쓰였다');
  const wrong = [];
  for (const { ref, ko: word, ids } of ov.verses) {
    const cut = ref.lastIndexOf('.'), text = await verseText(ref);
    const got = (ko.marks[ref.slice(0, cut)] || [])
      .filter(([v, s, e]) => v === +ref.slice(cut + 1) && text.slice(s, e) === word).map(m => m[3]);
    if (JSON.stringify(got) !== JSON.stringify(ids.filter(Boolean))) wrong.push(`${ref} ${word}: ${got}`);
  }
  none(wrong, '절마다 정한 인물이 그대로 표시되었다');
  none(ov.parents.filter(x => ko.people[x.id] && x.which.some(w => Boolean(ko.people[x.id][w]) !== (x.cat === 'show')))
    .map(x => `${x.id} ${x.cat}`), '적지 않기로 한 부모는 없고, 적기로 한 부모는 있다');
  none(Object.entries(ko.people).filter(([, p]) => ['father', 'mother'].some(w => p[w] && !ko.people[p[w]])).map(([id]) => id),
    '부모로 적힌 사람도 모두 인물 자료에 있다');
}

console.log(`People unit: ${count - failures.length}/${count} PASS`);
if (failures.length) process.exitCode = 1;
