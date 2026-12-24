// Spike 20 — 지명 매핑 전수 점검. 후보 목록을 만든다. 데이터 파일은 고치지 않는다.
//   node spikes/20-place-audit/audit.mjs [--raw <data/raw 경로>] [--dry]
// 원자료(data/raw)는 저장소에 없다. 경로를 --raw 나 ANTILEGO_RAW 로 넘긴다. 없으면 저장소의 data/raw 를 본다.
import { writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildContext } from './lib/context.mjs';
import { loadReview } from './lib/review.mjs';
import { buildCandidates } from './lib/candidates.mjs';
import { summarize } from './lib/summary.mjs';
import { renderMarkdown } from './lib/markdown.mjs';

const here = dirname(fileURLToPath(import.meta.url)), root = resolve(here, '../..');
const arg = name => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : null; };
const rawDir = arg('--raw') || process.env.ANTILEGO_RAW || join(root, 'data/raw');

const ctx = buildContext({ root, rawDir });
for (const [ver, r] of Object.entries(ctx.repro)) if (r.diffVerses) throw new Error(`${ver}: 옮겨 온 규칙이 배포된 밑줄과 ${r.diffVerses}절 다르다. rules.mjs·english.mjs 를 빌드에 맞춘 뒤 다시 돌린다.`);
for (const [ver, r] of Object.entries(ctx.refs)) if (r.missing || r.extra) throw new Error(`${ver}: place-refs.json 이 밑줄과 ${r.missing + r.extra}짝 다르다. spikes/11-reading-context/build.mjs 를 먼저 돌린다.`);
const result = buildCandidates(ctx, loadReview(root));
const summary = summarize(ctx, result);
if (!process.argv.includes('--dry')) {
  const lines = result.candidates.map(c => { const { id, ...rest } = c; return '  ' + JSON.stringify({ id, ...rest }); });
  writeFileSync(join(here, 'candidates.json'), `{\n "about": ${JSON.stringify('Spike 20 지명 점검 후보. 반영 전 판정용이다. evidence.mark = 제안하는 밑줄, evidence.now = 지금의 밑줄 [시작, 끝). affected = 바뀌는 밑줄 수(좌표는 그 점을 쓰는 밑줄 수)')},\n "summary": ${JSON.stringify(summary)},\n "candidates": [\n${lines.join(',\n')}\n ]\n}\n`);
  writeFileSync(join(here, 'CANDIDATES.md'), renderMarkdown(ctx, result, summary));
}
console.log(JSON.stringify(summary, null, 1));
