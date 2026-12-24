// 표시 데이터를 만든다. 원본(data/raw/)이 있어야 한다: bash spikes/08-versions/fetch_versions.sh
//   node spikes/18-units/build/build.mjs           web/data/lab/units/*.json 을 쓴다
//   node spikes/18-units/build/build.mjs --check   지금 규칙으로 다시 만든 것과 같은지 본다
// dict.json: 단위 사전. krv.json · kjv.json · bsb.json: 장마다의 표시 { "Gen.6": [[절, 시작 위치, 본문 글자, 단위, 수량, 덧붙이는 말], …] }
// 본문 글자를 함께 적어 두어, 본문이 바뀌면 화면에서 그 표시를 건너뛴다.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, RAW } from './usfx.mjs';
import { loadAll, findCandidates } from './survey.mjs';
import { toMarks } from './marks.mjs';
import { englishMarks } from './marks-en.mjs';
import { UNITS, NOTES, SOURCES } from '../dict/units.mjs';

export const VERSIONS = ['krv', 'kjv', 'bsb'];                        // 표시 데이터가 있는 역본
export const OUT = join(ROOT, 'web/data/lab/units');
const round = q => (typeof q === 'number' && !Number.isInteger(q) ? Number(q.toFixed(6)) : q);

export function dictJson() {
  const units = Object.fromEntries(Object.entries(UNITS).map(([k, { why, ...u }]) => [k, { ...u, src: u.src.filter(x => x !== 'bible') }]));
  const sources = Object.fromEntries(Object.entries(SOURCES).filter(([k]) => k !== 'bible').map(([k, s]) => [k, s.label]));
  return { versions: VERSIONS, units, notes: NOTES, sources };
}

export function marksJson(marks) {
  const out = {};
  for (const m of marks) {
    const [book, ch, v] = m.ref.split('.');
    const row = [Number(v), m.s, m.t, m.unit, round(m.qty), m.note];
    while (row.at(-1) == null) row.pop();
    (out[`${book}.${ch}`] ||= []).push(row);
  }
  return out;
}

// 사람이 차이를 읽을 수 있게 장마다 한 줄로 적는다.
const lines = obj => '{\n' + Object.entries(obj).map(([k, v]) => `${JSON.stringify(k)}:${JSON.stringify(v)}`).join(',\n') + '\n}\n';
const dictText = d => '{\n' + Object.entries(d).map(([k, v]) => `${JSON.stringify(k)}:${Array.isArray(v) ? JSON.stringify(v) : lines(v).trimEnd()}`).join(',\n') + '\n}\n';

if (import.meta.url === `file://${process.argv[1]}`) {
  if (!existsSync(RAW.kjv) || !existsSync(RAW.bsb)) { console.error('data/raw/ 에 KJV·BSB 원본이 없다. bash spikes/08-versions/fetch_versions.sh'); process.exit(1); }
  const all = loadAll();
  const { marks, clash } = toMarks(findCandidates(all), all.krv);
  if (clash.length) { console.error('지명이나 다른 표시와 겹친다:', clash); process.exit(1); }
  const en = englishMarks(all, marks);
  const files = { 'dict.json': dictText(dictJson()), 'krv.json': lines(marksJson(marks)), 'kjv.json': lines(marksJson(en.kjv.marks)), 'bsb.json': lines(marksJson(en.bsb.marks)) };
  if (process.argv.includes('--check')) {
    const old = Object.keys(files).filter(f => { try { return readFileSync(join(OUT, f), 'utf8') !== files[f]; } catch { return true; } });
    console.log(old.length ? `다시 만들어야 한다: ${old.join(', ')}` : `그대로다(표시 ${marks.length}개)`);
    process.exit(old.length ? 1 : 0);
  }
  mkdirSync(OUT, { recursive: true });
  for (const [f, text] of Object.entries(files)) { writeFileSync(join(OUT, f), text); console.log(`${f} ${(text.length / 1024).toFixed(1)}k자`); }
  console.log(`영어 표시 KJV ${en.kjv.marks.length}개, BSB ${en.bsb.marks.length}개`);
  console.log(`표시 ${marks.length}개, ${new Set(marks.map(m => m.ref)).size}절, ${Object.keys(marksJson(marks)).length}장`);
}
