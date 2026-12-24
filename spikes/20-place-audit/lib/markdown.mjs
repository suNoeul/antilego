// candidates 를 사람이 읽는 표로 옮긴다.
import { TYPES } from './candidates.mjs';
const PAD = 11;

/** 본문에서 표시된 자리 둘레만 보여 준다. **제안하는 밑줄**, ~~지금의 밑줄~~ */
/** 권하는 답이 "지금 그대로"인 묶음(라합). 이때는 고치는 법이 "다르게 정한다면" 쪽에 온다 */
const keeps = c => c.group && c.proposal.rec === '더하지 않는다';

export function quote(ev, pad = PAD) {
  // 지금의 밑줄에서 제안과 겹치는 부분은 빼고, 남는 조각만 취소선으로 보인다 (**에셈**~~과~~)
  const rest = ev.now.flatMap(([s, e]) => ev.mark.reduce((parts, [a, b]) => parts.flatMap(([x, y]) => [[x, Math.min(y, a)], [Math.max(x, b), y]].filter(([p, q]) => p < q)), [[s, e]]));
  const marks = [...ev.mark.map(m => ({ s: m[0], e: m[1], w: '**' })), ...rest.map(m => ({ s: m[0], e: m[1], w: '~~' }))].sort((a, b) => a.s - b.s || b.e - a.e);
  const flat = []; for (const m of marks) if (flat.every(f => m.s >= f.e || m.e <= f.s)) flat.push(m);
  const t = ev.text; if (!flat.length) return t.slice(0, pad * 4) + (t.length > pad * 4 ? '…' : '');
  let out = '', at = Math.max(0, flat[0].s - pad); if (at > 0) out += '…';
  for (const m of flat) { if (m.s - at > pad * 2 + 2) { out += t.slice(at, at + pad) + ' … ' + t.slice(m.s - pad, m.s); } else out += t.slice(at, m.s); out += `${m.w}${t.slice(m.s, m.e)}${m.w}`; at = m.e; }
  const end = Math.min(t.length, at + pad); return (out + t.slice(at, end) + (end < t.length ? '…' : '')).replace(/\|/g, '/');
}
const more = c => (c.verses.length > 1 ? ` (외 ${c.verses.length - 1}절)` : '');
const cite = c => c.evidence[0] ? `${c.evidence[0].ver === 'krv' ? '' : c.evidence[0].ver.toUpperCase() + ' '}${c.evidence[0].ref} ${quote(c.evidence[0], c.evidence[0].ver === 'krv' ? PAD : 22)}${more(c)}` : '';
const name = c => c.group ? `${c.title}` : `${c.en} \`${c.pid}\``;
function change(c) {
  if (c.group) return c.proposal.rec ? `권함: ${c.proposal.rec}` : `${c.proposal.change}`;
  if (c.type === '좌표 불확실') { const e = c.proposal.entry; return e.uncertain ? `\`${e.label}\`(신뢰 ${e.time_total}) → 불확실 표시` : `\`${e.was.label}\`(신뢰 ${e.was.time_total}) → \`${e.label}\`(신뢰 ${e.time_total})${c.km ? `, ${c.km}km` : ''}`; }
  if (c.type === '동명이지') return `\`${c.ko_now}\`: ${c.other.en} → ${c.en}${c.proposal.with ? ` (${c.proposal.with}와 함께)` : ' (그대로 두어도 됨)'}`;
  if (c.needs_decision) return `권함: ${c.proposal.rec}`;
  const now = c.ko_now ? `\`${c.ko_now}\`` : '없음';
  const e = c.proposal.entry, extra = [e.alt ? `이형 ${e.alt.map(a => `\`${a}\``).join('·')}` : '', e.skip ? `제외 ${e.skip.join('·')}` : '', e.at ? `절 추가 ${e.at.join('·')}` : ''].filter(Boolean).join(', ');
  return `${now} → ${c.ko_new === null ? '표시 안 함' : c.ko_new === c.ko_now ? '그대로' : `\`${c.ko_new}\``}${extra ? ` (+ ${extra})` : ''}`;
}
function draft(c) {
  let e = c.proposal.entry, head = '';
  if (!e && c.proposal.other) { e = c.proposal.other; head = '표시한다면 '; }
  if (!e) return c.proposal.with ? `${c.proposal.with}의 항목으로 풀림` : c.proposal.change ? `\`${c.proposal.file.split('/').pop()}\`: ${c.proposal.change}` : '없음(그대로)';
  const { evidence, note, was, en, ...short } = e; if (typeof was === 'object' && was) short.was = was.label;
  return `${head}\`"${c.proposal.key}": ${JSON.stringify(short)}\``;
}
const source = c => { const s = c.source; if (!s) return '여러 장소'; return `${s.openbible.slice(0, 3).join('/')}${s.original ? ` ${s.original}` : ''}`; };
const table = (head, rows) => [`| ${head.join(' | ')} |`, `|${head.map(() => '---').join('|')}|`, ...rows.map(r => `| ${r.join(' | ')} |`)].join('\n');

export function renderMarkdown(ctx, R, S) {
  const C = R.candidates, out = [];
  out.push(`# 지명 후보 목록 (Spike 20)

2026-12-24. \`audit.mjs\`가 만든 파일이다. 손으로 고치지 않는다. 같은 내용의 기계용 파일은 \`candidates.json\`이고, 오버라이드 사전에 넣을 항목의 전문(근거 절과 메모 포함)도 거기에 있다.

**아직 아무것도 반영하지 않았다.** 후보 ${C.length}건 가운데 ${S.needs_decision}건은 순호 님의 판정이 필요하다.

읽는 법
- **굵은 글씨**는 제안하는 밑줄(좌표 후보에서는 그 점을 쓰는 낱말), ~~취소선~~은 빼거나 옮길 지금의 밑줄이다. 인용은 개역한글이고, 영어 역본은 KJV·BSB로 적었다.
- **영향**은 그 후보를 반영할 때 바뀌는 밑줄의 수다. 좌표 후보는 그 점을 쓰는 밑줄의 수다. 판정이 필요한 표기 후보는 두 답 가운데 더 크게 바뀌는 쪽의 수이고, 세부 유형이 "가려진 표기"인 후보는 빼지 않으면 드러날 밑줄의 수다. 영향이 큰 것부터 늘어놓았다.
- **확신**: 상은 본문과 원자료가 모두 뒷받침한다. 중은 하나가 약하거나 해석이 조금 들어간다. 하는 해석이 갈린다.
- 원자료는 OpenBible(번역 10종의 이름)과 STEPBible TIPNR(원어)이다. 신뢰 점수는 OpenBible의 \`time_total\`(1000점 만점)이다.

## 유형별 건수

${table(['유형', '후보', '영향(밑줄)', '판정 필요', '세부'], TYPES.map(t => { const x = S.types[t]; return [t, x.count, x.affected, x.needs_decision, Object.entries(x.sub).sort((a, b) => b[1].affected - a[1].affected).map(([k, v]) => `${k} ${v.count}건(${v.affected})`).join(' · ')]; }))}
`);
  out.push(`## 상위 50건 (모든 유형)

${table(['번호', '유형', '지명', '지금 → 제안', '영향', '근거 절', '원자료 표기', '수정 초안', '확신'], C.slice(0, 50).map(c => [c.id, `${c.type}<br>${c.sub}`, name(c), change(c), c.affected, cite(c), source(c), draft(c), `${c.confidence}${c.needs_decision ? '<br>판정 필요' : ''}`]))}
`);
  const ask = C.filter(c => c.needs_decision && c.type !== '좌표 불확실'), askC = C.filter(c => c.needs_decision && c.type === '좌표 불확실' && c.group);
  out.push(`## 판정이 필요한 후보

좌표가 불확실한 장소는 하나씩 정하기보다 규칙으로 정하는 편이 낫다(\`RESULT.md\`의 판정 요청). 그래서 여기에는 표기와 해석에 관한 것만 모았다.

${table(['번호', '지명', '왜 판정이 필요한가', '영향', '근거 절', '권하는 답', '다르게 정한다면'], [...ask, ...askC].map(c => [c.id, name(c), c.reason, c.affected, cite(c), c.group && !keeps(c) ? `${c.proposal.rec}: ${c.proposal.change}` : c.proposal.rec, !c.group ? c.proposal.other_text : keeps(c) ? c.proposal.change : c.proposal.other_text || '지금 그대로 둔다']))}
`);
  for (const t of TYPES) {
    const x = C.filter(c => c.type === t); if (!x.length) continue;
    out.push(`## ${t} — ${x.length}건\n\n${table(['번호', '세부', '지명', '지금 → 제안', '영향', '근거 절', '원자료 표기', '확신'], x.map(c => [c.id, c.sub, name(c), change(c), c.affected, cite(c), source(c), `${c.confidence}${c.needs_decision ? '·판정' : ''}`]))}\n`);
  }
  return out.join('\n');
}
