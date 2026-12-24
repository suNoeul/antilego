// 점검 결과의 숫자를 한곳에서 센다. RESULT.md 와 CANDIDATES.md 의 숫자는 모두 여기서 나온다.
import { classifyHidden, compareVersions, outsideSource, count, TYPES } from './candidates.mjs';
import { diffByPlace } from './review.mjs';
import { propose, borrowedKo } from './detect.mjs';
import { plantedErrors } from './selfcheck.mjs';

const tally = (rows, key, add = () => 1) => { const o = {}; for (const r of rows) { const k = key(r); o[k] = (o[k] || 0) + add(r); } return o; };

export function summarize(ctx, R) {
  const { candidates: C, entries } = R;
  const types = Object.fromEntries(TYPES.map(t => { const x = C.filter(c => c.type === t); return [t, { count: x.length, affected: x.reduce((a, c) => a + c.affected, 0), needs_decision: x.filter(c => c.needs_decision).length, confidence: tally(x, c => c.confidence), sub: Object.fromEntries(Object.keys(tally(x, c => c.sub)).map(s => { const y = x.filter(c => c.sub === s); return [s, { count: y.length, affected: y.reduce((a, c) => a + c.affected, 0) }]; })) }]; }));

  // 바뀌는 밑줄 수
  const total = d => { const o = { removed: 0, added: 0, widened: 0 }; for (const x of d.values()) for (const k of Object.keys(o)) o[k] += x[k]; return o; };
  const change = {};
  for (const ver of ['krv', 'kjv', 'bsb']) {
    const now = ver === 'krv' ? ctx.sim.mentions : ctx.simEn[ver].mentions;
    change[ver] = { now: count(now), items: count(R.T[ver].mentions), all: count(R.F[ver].mentions), items_change: total(diffByPlace(now, R.T[ver].mentions)), all_change: total(diffByPlace(now, R.F[ver].mentions)) };
  }

  // 표시되지 않는 장소의 원인
  const hidden = classifyHidden(ctx, R), known = hidden.filter(h => h.known);
  const cause = rows => Object.fromEntries(Object.keys(tally(rows, h => h.cause)).map(k => { const y = rows.filter(h => h.cause === k); return [k, { places: y.length, verses: y.reduce((a, h) => a + h.verses, 0) }]; }).sort((a, b) => b[1].places - a[1].places));

  // 기계의 판정과 사람의 판단 비교
  const shown = entries.filter(e => e.info.displayed), human = entries.filter(e => e.human);
  const bad = v => ['wrong', 'josa'].includes(v), good = v => ['ok', 'gloss'].includes(v);
  const judged = [...ctx.info.values()].filter(i => i.displayed && i.ko);
  const verdicts = tally(judged, i => entries.find(e => e.pid === i.id)?.verdict.verdict || 'ok/gloss(항목 없음)');
  const saidWrong = shown.filter(e => bad(e.verdict.verdict)), saidWeak = shown.filter(e => e.verdict.verdict === 'weak');
  const falseAlarm = saidWrong.filter(e => e.act === 'ok' || (e.act === 'alt')).map(e => e.en);
  const missed = shown.filter(e => good(e.verdict.verdict) && e.act === 'fix' && e.sub === '다른 낱말').map(e => e.en);
  const borrowed = [...ctx.info.values()].filter(i => i.displayed && good(entries.find(e => e.pid === i.id)?.verdict.verdict || 'ok')).map(i => [i, borrowedKo(ctx, i)]).filter(x => x[1]).map(([i, b]) => ({ en: i.en, ko: i.ko, ...b }));
  const planted = plantedErrors(ctx, entries);
  const fixes = human.filter(e => e.act === 'fix'), auto = fixes.map(e => propose(ctx, e.info)), wrongKo = fixes.filter((e, i) => auto[i].ko !== e.ko);
  const machine = { said_wrong: saidWrong.length, false_alarm: falseAlarm, said_weak: saidWeak.length, weak_but_right: saidWeak.filter(e => e.act === 'ok' || e.act === 'alt').length, missed_by_sound: missed, borrowed: borrowed.map(b => `${b.en}(${b.ko}↔${b.text})`), missed_after_borrowed: missed.filter(m => !borrowed.some(b => b.en === m)), planted: planted.kinds, planted_missed: planted.missed.slice(0, 40),
    proposals: { accepted_as_is: entries.length - human.length, human_fix: fixes.length, human_fix_same_main: fixes.length - wrongKo.length, no_name_in_text: human.filter(e => e.act === 'none').length } };

  return {
    checked: '2026-12-24', reproduction: ctx.repro, place_refs: ctx.refs, outside_source: outsideSource(ctx),
    places: { openbible: ctx.ob.size, shown: Object.keys(ctx.web.places).length, hidden: hidden.length, shown_after: R.T.shown.size },
    pairs: tally([...ctx.sim.status.values()], s => s),
    candidates: C.length, needs_decision: C.filter(c => c.needs_decision).length, types, change,
    hidden: { all: cause(hidden), known_243: cause(known), known_places: known.length, known_with_verses: known.filter(h => h.verses).length, known_verses: known.reduce((a, h) => a + h.verses, 0), solved: hidden.filter(h => h.solved).length, known_solved: known.filter(h => h.solved).length },
    versions: (({ rest, ...x }) => ({ ...x, rest: Object.fromEntries(Object.entries(rest).map(([k, v]) => [k, v.length])) }))(compareVersions(ctx, R)),
    coords: tally([...ctx.info.values()].filter(i => i.displayed), i => R.coordOf.get(i.id).grade), coords_mentions: tally([...ctx.info.values()].filter(i => i.displayed), i => R.coordOf.get(i.id).grade, i => i.n),
    people_suffix: R.groupNumbers.people, machine, verdicts,
  };
}
