// 판정이 끝난 후보로 오버라이드 사전의 초안을 만든다. data/ 와 web/ 에는 쓰지 않는다.
//   node spikes/20-place-audit/draft.mjs --out <파일> [--confidence 상,중] [--with-ask] [--except D2-001,D2-002] [--plain]
// --with-ask 는 "판정 필요" 후보까지 권하는 답대로 넣는다. --plain 은 지금의 build.py 가 모르는 alt·skip·at 을 뺀다.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export function mergeDraft(overrides, candidates, { confidence = ['상', '중', '하'], withAsk = false, except = [], plain = false } = {}) {
  const out = { ...overrides }, used = [];
  const pool = candidates.filter(c => c.proposal.file?.endsWith('places.ko.overrides.json') && !except.includes(c.id));
  // 판정 전이라도 지금의 표기가 틀렸으면 그 밑줄은 뺀다(어느 쪽으로 정해도 틀렸다)
  if (!withAsk) for (const c of pool) if (c.needs_decision && c.proposal.interim) { out[c.proposal.key] = c.proposal.interim; used.push(c.id); }
  const chosen = pool.filter(c => !(c.needs_decision && !withAsk) && confidence.includes(c.confidence));
  for (const c of chosen) {
    if (!c.proposal.entry) continue;
    const { alt, skip, at, ...entry } = c.proposal.entry;
    out[c.proposal.key] = plain ? entry : { ...entry, ...(alt ? { alt } : {}), ...(skip ? { skip } : {}), ...(at ? { at } : {}) };
    used.push(c.id);
  }
  // 해석 묶음은 장소 항목이 다 들어간 뒤에 얹는다: 이미 있는 표기는 그대로 두고 제외·추가할 절만 합친다
  for (const c of chosen) {
    if (!c.proposal.entries) continue;
    let touched = false;
    for (const [pid, { skip, at, ...entry }] of Object.entries(c.proposal.entries)) {
      if (entry.ko === null) { out[pid] = entry; touched = true; continue; }
      if (plain) continue;                                        // 절 단위 항목뿐이라 지금의 빌더에는 넣을 것이 없다
      const base = out[pid]?.ko ? out[pid] : entry, join2 = (a, b) => [...new Set([...(a || []), ...(b || [])])];
      out[pid] = { ...base, ...(skip ? { skip: join2(base.skip, skip) } : {}), ...(at ? { at: join2(base.at, at) } : {}) };
      touched = true;
    }
    if (touched) used.push(c.id);
  }
  return { overrides: out, used };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const here = dirname(fileURLToPath(import.meta.url)), root = resolve(here, '../..');
  const arg = n => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : null; }, out = arg('--out');
  if (!out) { console.error('--out <파일> 이 필요하다'); process.exit(2); }
  if (['data', 'web'].some(d => resolve(out).startsWith(join(root, d) + '/'))) { console.error('data/ 와 web/ 에는 쓰지 않는다. 반영은 사람이 한다'); process.exit(2); }
  const json = p => JSON.parse(readFileSync(join(root, p), 'utf8'));
  const r = mergeDraft(json('data/derived/places.ko.overrides.json'), json('spikes/20-place-audit/candidates.json').candidates,
    { confidence: (arg('--confidence') || '상,중,하').split(','), withAsk: process.argv.includes('--with-ask'), except: (arg('--except') || '').split(',').filter(Boolean), plain: process.argv.includes('--plain') });
  writeFileSync(out, JSON.stringify(r.overrides, null, 1) + '\n');
  console.log(`후보 ${r.used.length}건을 넣은 사전 ${Object.keys(r.overrides).length}항목 → ${out}`);
}
