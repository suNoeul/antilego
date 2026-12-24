// 점검 결과를 후보 목록으로 묶는다. 읽기만 한다. 데이터 파일은 고치지 않는다.
import { findAll } from './rules.mjs';
import { buildEntries, trialOverrides, trial, diffByPlace, askSpecs, asOverride, applied, surfacing, wrongNow } from './review.mjs';
import { namedCount, NAMED_MIN } from './detect.mjs';
import { judgeCoord } from './coords.mjs';
import { koRefOf } from './context.mjs';

export const TYPES = ['오탐', '경계', '누락', '동명이지', '역본 불일치', '좌표 불확실'];
export const PEOPLE_TAIL = ['인'];

const count = mentions => { let n = 0; for (const ms of mentions.values()) n += ms.length; return n; };
const pairsOf = mentions => { const s = new Set(); for (const [osis, ms] of mentions) for (const m of ms) s.add(`${m[2]}|${osis}`); return s; };
const spansOf = (mentions, pid) => { const out = []; for (const [osis, ms] of mentions) for (const m of ms) if (m[2] === pid) out.push([osis, m[0], m[1]]); return out; };

/** 원자료가 적은 이름들 */
export function sourceForms(info) {
  const names = Object.entries(info.place.names).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, 4).map(([n]) => n);
  const link = info.links[0];
  return { openbible: names.length ? names : [info.en], ...(link ? { tipnr: link.rec.key, original: (link.sub || link.rec.subs[0])?.orig || null } : {}) };
}

/** 근거 절 하나. mark: 제안하는 밑줄, now: 지금 그 장소로 그어진 밑줄 */
export function evidenceAt(ctx, pid, osis, mark, ver = 'krv') {
  const text = ctx.web.text[ver][osis];
  const sim = ver === 'krv' ? ctx.sim : ctx.simEn[ver];
  const now = (sim.mentions.get(osis) || []).filter(m => m[2] === pid).map(m => [m[0], m[1]]);
  const v = ctx.info.get(pid)?.verseMap.get(osis);
  return { ver, osis, ref: koRefOf(ctx, osis), named: v ? namedCount(v) : null, text, mark, now: now.filter(n => !mark.some(m => m[0] === n[0] && m[1] === n[1])) };
}

/** 후보의 근거 절들. 이름이 분명한 절(번역 10종이 이름으로 부른 수)을 앞에 둔다. */
function evidenceList(ctx, pid, spans, max = 3) {
  const by = new Map();
  for (const [osis, s, e] of spans) { if (!by.has(osis)) by.set(osis, []); by.get(osis).push([s, e]); }
  const strength = o => { const v = ctx.info.get(pid).verseMap.get(o); return v ? namedCount(v) : 0; };
  return [...by.keys()].sort((a, b) => strength(b) - strength(a) || ctx.verseKey(a) - ctx.verseKey(b)).slice(0, max).map(o => evidenceAt(ctx, pid, o, by.get(o)));
}

function reasonOf(ctx, e, ties) {
  if (e.why) return e.why;
  const { info } = e;
  switch (e.sub) {
    case '조사 포함': return `지금 표기 \`${info.ko}\`에 조사가 붙어 있다`;
    case '이름 일부': return `이름의 일부(\`${info.ko}\`)만 잡고 있다`;
    case '다른 낱말': return `지금 표기 \`${info.ko}\`는 이 지명의 이름이 아니다`;
    case '표기 이형': return `지금 표기 \`${info.ko}\`로는 찾지 못하는 절이 있다`;
    case '신뢰도': return `표기는 맞지만 자동 매핑의 신뢰도 ${info.conf}가 문턱 0.6에 못 미쳐 표시되지 않는다`;
    case '밀려남': return ties.length ? `표기는 맞지만 ${ties.join('·')}의 틀린 표기가 같은 자리를 차지한다` : '표기는 맞지만 같은 자리를 다른 장소가 차지한다';
    default: return info.ko ? `자동 매핑 \`${info.ko}\`가 틀려서 표시되지 않는다` : '한글 표기가 없어서 표시되지 않는다';
  }
}

/** 오버라이드 사전에 넣을 항목의 초안 */
export function draftOf(e, evidence, reason, spec) {
  const cat = spec.ko === null ? 'suppress' : e.info.ko ? 'fix' : 'add';
  return { cat, conf: spec.ko === null ? 0 : 1, en: e.en, ko: spec.ko, ...(spec.alt?.length ? { alt: spec.alt } : {}), ...(spec.skip?.length ? { skip: spec.skip } : {}), ...(e.at.length ? { at: e.at } : {}),
    evidence: evidence ? `${evidence.osis} ${evidence.text}` : '', note: `Spike 20: ${reason}`, was: e.info.ko };
}

/** 같은 자리를 두 장소가 다투다가 밀린 짝. [{ loser, winner, verses:[osis] }] */
export function tiesOf(ctx, sim) {
  const m = new Map();
  for (const [key, st] of sim.status) {
    if (st !== 'overlap_lost') continue;
    const [pid, osis] = key.split('|');
    const mine = sim.candidates.get(osis).filter(c => c[2] === pid);
    for (const w of sim.mentions.get(osis)) if (mine.some(c => c[0] === w[0] && c[1] === w[1])) {
      const k = `${pid}|${w[2]}`;
      if (!m.has(k)) m.set(k, { loser: pid, winner: w[2], verses: [] });
      if (!m.get(k).verses.includes(osis)) m.get(k).verses.push(osis);
    }
  }
  return [...m.values()];
}

export function buildCandidates(ctx, review) {
  const entries = buildEntries(ctx, review);
  const overrides = trialOverrides(ctx, entries);
  const T = trial(ctx, overrides);                                                       // 장소별 항목만 반영
  const F = trial(ctx, overrides, { extraTail: PEOPLE_TAIL, ownFirst: true });            // 규칙 두 가지까지 반영
  const P = trial(ctx, overrides, { extraTail: PEOPLE_TAIL });
  const diff = diffByPlace(ctx.sim.mentions, T.krv.mentions);
  const en = pid => ctx.info.get(pid).en;
  const ties = tiesOf(ctx, ctx.sim);
  const entryOf = new Map(entries.map(e => [e.pid, e]));
  const out = [];
  const push = c => { out.push(c); return c; };
  const base = info => ({ pid: info.id, en: info.en, ko_now: info.ko, mentions_now: info.n, refs: info.place.verses.length, source: sourceForms(info) });

  // ── 1. 표기 항목: 오탐 · 경계 · 누락 ─────────────────────────────────────────
  for (const e of entries) {
    if (!e.type || e.sub === '밀려남' || applied(e, ctx.der.overrides[e.pid])) continue;
    const ask = e.act === 'ask';
    const from = ask && e.verses ? T.krv.mentions : ctx.sim.mentions;                      // 절이 정해진 판정은 그 판정만의 변화를 센다
    const none = { removed: 0, added: 0, widened: 0 }, size = d => d.removed + d.added + d.widened;
    let d = diff.get(e.pid) || none, after = T.krv.mentions, spec = { ko: e.ko, alt: e.alt, skip: e.skip }, two = null;
    if (ask) {
      two = askSpecs(e);
      let best = null;
      for (const x of [two.rec, two.other]) {
        if (!x) continue;
        const o = { ...overrides, [e.pid]: asOverride(x) };
        let m = trial(ctx, o).krv.mentions, y = diffByPlace(from, m).get(e.pid) || none;
        if (!size(y)) { m = trial(ctx, o, { extraTail: PEOPLE_TAIL }).krv.mentions; y = diffByPlace(from, m).get(e.pid) || none; }    // `거라사인` 처럼 …인 규칙이 있어야 붙는 곳
        if (!best || size(y) > size(best.d)) best = { d: y, after: m };
      }
      if (best) { d = best.d; after = best.after; }
    }
    const beforeSpans = spansOf(from, e.pid), beforeKeys = new Set(beforeSpans.map(x => x.join(':')));
    const afterSpans = spansOf(after, e.pid), fresh = afterSpans.filter(x => !beforeKeys.has(x.join(':')));
    const gone = beforeSpans.filter(x => !new Set(afterSpans.map(y => y.join(':'))).has(x.join(':')));
    const ev = fresh.length ? evidenceList(ctx, e.pid, fresh) : evidenceList(ctx, e.pid, gone.length ? gone : beforeSpans).map(x => ({ ...x, now: x.mark, mark: [] }));
    if (!ev.length) { const v = e.info.place.verses.find(x => ctx.web.text.krv[x.osis]); if (v) ev.push(evidenceAt(ctx, e.pid, v.osis, findAll(ctx.web.text.krv[v.osis], e.ko || ''))); }
    const reason = reasonOf(ctx, e, []) + (ask && !e.info.place.chosen ? '. 원자료에 좌표가 없어서, 표시하기로 정해도 지금은 밑줄이 붙지 않는다' : '');
    const change = { removed: d.removed, added: d.added, widened: d.widened }, main = ask ? two.rec : spec;
    const words = x => (!x ? (e.info.displayed ? '지금 그대로 둔다' : '지금처럼 표시하지 않는다') : x.ko === null ? '밑줄을 뺀다' : x.skip?.length ? '이 자리만 뺀다' : x.alt?.length && x.ko === e.info.ko ? `\`${x.alt.join('`·`')}\`에도 긋는다` : `\`${x.ko}\`에 긋는다`);
    push({ type: e.type, sub: e.sub, ...base(e.info), ko_new: ask ? (main ? main.ko : e.info.displayed ? e.info.ko : null) : spec.ko, alt: main?.alt || [], affected: size(d), change,
      ...(e.info.displayed ? {} : { english: { kjv: spansOf(F.kjv.mentions, e.pid).length, bsb: spansOf(F.bsb.mentions, e.pid).length } }),
      evidence: ev, verses: [...new Set([...fresh, ...gone].map(x => x[0]))].sort((x, y) => ctx.verseKey(x) - ctx.verseKey(y)),
      proposal: { file: 'data/derived/places.ko.overrides.json', key: e.pid, entry: main ? draftOf(e, ev[0], reason, main) : null, ...(ask ? { rec: words(two.rec), other: two.other ? draftOf(e, ev[0], reason, two.other) : null, other_text: words(two.other) } : {}),
        ...(wrongNow(e) ? { interim: draftOf(e, ev[0], `판정과 상관없이 지금의 \`${e.info.ko}\`는 틀렸다`, { ko: null }) } : {}), replaces: Boolean(e.info.override) },
      confidence: e.conf, needs_decision: ask, reason, checked: e.human ? '사람' : '기계+확인' });
  }

  // 지금은 가려져 있지만 위의 항목을 반영하면 드러나는 틀린 표기
  for (const { e, spans } of surfacing(ctx, entries, overrides)) {
    const by = [...new Set(spans.flatMap(([o, s, t]) => (ctx.sim.mentions.get(o) || []).filter(m => m[0] < t && s < m[1]).map(m => en(m[2]))))];
    const ev = evidenceList(ctx, e.pid, spans).map(x => ({ ...x, now: x.mark, mark: [] }));
    const reason = `${e.why}. 지금은 ${by.join('·')}의 틀린 표기에 가려 보이지 않지만, 그것을 고치면 이 장소의 틀린 표기(\`${e.info.ko}\`)가 드러난다. 함께 빼야 한다`;
    push({ type: '오탐', sub: '가려진 표기', ...base(e.info), ko_new: null, alt: [], affected: spans.length, change: { removed: 0, added: 0, widened: 0 }, evidence: ev, verses: [...new Set(spans.map(x => x[0]))],
      proposal: { file: 'data/derived/places.ko.overrides.json', key: e.pid, entry: draftOf(e, ev[0], reason, { ko: null }), replaces: false }, confidence: e.conf, needs_decision: false, reason, checked: e.human ? '사람' : '기계+확인' });
  }

  // ── 2. 동명이지: 같은 자리를 다투다 밀린 짝 ──────────────────────────────────
  for (const t of ties) {
    const L = ctx.info.get(t.loser), W = ctx.info.get(t.winner), le = entryOf.get(t.loser), we = entryOf.get(t.winner);
    if (le && le.act !== 'ok' && le.ko !== L.ko) continue;                                 // 밀린 쪽의 표기도 틀렸으면 위의 항목에서 다룬다
    const back = t.verses.filter(o => (T.krv.mentions.get(o) || []).some(m => m[2] === t.loser));
    const spans = t.verses.flatMap(o => ctx.sim.candidates.get(o).filter(c => c[2] === t.loser).map(c => [o, c[0], c[1]]));
    const wrong = we && we.type && we.ko !== W.ko;
    const reason = wrong ? `이 자리의 \`${L.ko}\`는 ${L.en}인데, ${W.en}의 틀린 표기가 같은 낱말이라 ${W.en}(으)로 연결되어 있다. ${W.en}의 표기를 고치면 풀린다`
      : `원자료가 이 절에 두 장소(${L.en}, ${W.en})를 모두 적었고 한글 표기도 같다. 빌드는 ID 순서로 하나를 고른다`;
    push({ type: '동명이지', sub: wrong ? '틀린 표기가 자리를 차지' : '원자료가 둘 다 나열', ...base(L), ko_new: L.ko, alt: [], other: { pid: W.id, en: W.en }, affected: t.verses.length,
      change: { removed: 0, added: back.length, widened: 0 }, evidence: evidenceList(ctx, t.loser, spans), verses: t.verses,
      proposal: wrong ? { file: 'data/derived/places.ko.overrides.json', key: W.id, entry: null, note: `${W.en}의 후보와 함께 풀린다` } : { file: null, entry: null, note: '두 장소가 가까워 그대로 두어도 된다' },
      confidence: wrong ? '상' : '하', needs_decision: false, reason, checked: '기계+확인' });
  }

  // ── 3. 좌표 불확실 ──────────────────────────────────────────────────────────
  const coordOf = new Map([...ctx.info.values()].map(i => [i.id, judgeCoord(i.place)]));
  const interpreted = new Set(review.groups.flatMap(g => g.places || []));
  for (const i of ctx.info.values()) {
    const e = entryOf.get(i.id), j = coordOf.get(i.id);
    if (!i.displayed || interpreted.has(i.id) || (e && e.act === 'none') || !['other', 'unknown', 'low'].includes(j.grade)) continue;
    const spans = spansOf(T.krv.mentions, i.id), ev = evidenceList(ctx, i.id, spans.length ? spans : spansOf(ctx.sim.mentions, i.id), 1);
    const c = j.chosen, t = j.top;
    const reason = j.grade === 'other' ? `지금 점은 \`${c.label}\`(신뢰 ${c.time}, 문헌 ${c.votes}건)에 있고, 원자료의 1순위는 \`${t.label}\`(신뢰 ${t.time}, 문헌 ${t.votes}건)이다${j.km === null ? '' : `. 두 곳은 ${Math.round(j.km)}km 떨어져 있다`}`
      : j.grade === 'unknown' ? `원자료의 1순위 견해가 \`${{ unknown_place: '위치를 모름', not_a_place: '지명이 아님', not_a_proper_name: '고유명사가 아님' }[t.special] || t.label}\`(신뢰 ${t.time})이다. 지금 점은 \`${c.label}\`(신뢰 ${c.time})에 있다`
        : `원자료의 1순위 후보(\`${c.label}\`)도 신뢰가 ${c.time}/1000이다`;
    const entry = j.grade === 'other' && t.lonlat ? { en: i.en, lon: t.lonlat[0], lat: t.lonlat[1], label: t.label, time_total: t.time, was: { lon: c.lonlat[0], lat: c.lonlat[1], label: c.label, time_total: c.time } }
      : { en: i.en, uncertain: true, label: c.label, time_total: c.time };
    push({ type: '좌표 불확실', sub: { other: '다른 후보가 앞섬', unknown: '위치 모름·지명 아님', low: '신뢰 낮음' }[j.grade], ...base(i), ko_new: e && e.ko && e.act !== 'ask' ? e.ko : i.ko, alt: [], affected: spans.length || i.n,
      change: { removed: 0, added: 0, widened: 0 }, km: j.km === null ? null : Math.round(j.km), evidence: ev, verses: [...new Set(spans.map(x => x[0]))],
      proposal: { file: 'data/derived/places.coords.overrides.json (새 파일)', key: i.id, entry }, confidence: j.grade === 'other' ? (t.time >= 700 ? '상' : t.time >= 400 ? '중' : '하') : '중',
      needs_decision: j.grade !== 'other' || t.time < 500, reason, checked: '기계' });
  }

  // ── 4. 규칙·해석에 걸린 묶음 ─────────────────────────────────────────────────
  const groupNumbers = {};
  for (const g of review.groups) {
    let evidence = [], verses = [], affected = 0, change = { removed: 0, added: 0, widened: 0 }, places = g.places || [], english = null;
    if (g.id === 'people-suffix') {
      const d = diffByPlace(T.krv.mentions, P.krv.mentions);
      for (const [pid, x] of d) { change.added += x.added; change.removed += x.removed; change.widened += x.widened; for (const k of x.addedKeys) verses.push(k.split(':')[0]); places.push(pid); }
      places = [...d].sort((a, b) => b[1].added - a[1].added).map(([pid]) => pid);
      affected = change.added + change.removed + change.widened;
      evidence = g.evidence.map(o => { const m = P.krv.mentions.get(o).find(x => !(T.krv.mentions.get(o) || []).some(y => y[0] === x[0] && y[2] === x[2])); return evidenceAt(ctx, m[2], o, [[m[0], m[1]]]); });
      groupNumbers.people = [...d].map(([pid, x]) => [en(pid), x.added]).sort((a, b) => b[1] - a[1]);
    } else if (g.id === 'english-alias') {
      english = {};
      for (const ver of ['kjv', 'bsb']) {
        const d = diffByPlace(T[ver].mentions, F[ver].mentions); let r = 0, a = 0;
        for (const [pid, x] of d) { r += x.removed + x.widened; a += x.added + x.widened; if (x.removed || x.widened) places.push(pid); for (const k of [...x.addedKeys, ...x.removedKeys]) verses.push(k.split(':')[0]); }
        english[ver] = { removed: r, added: a }; affected += Math.max(r, a);
      }
      places = [...new Set(places)];
      evidence = g.evidence.map(o => { const now = (ctx.simEn.kjv.mentions.get(o) || []), next = F.kjv.mentions.get(o); const bad = now.find(x => !next.some(y => y[0] === x[0] && y[2] === x[2])); const fix = next.find(y => y[0] === bad[0]); return { ...evidenceAt(ctx, bad[2], o, [[fix[0], fix[1]]], 'kjv'), now: [], link_now: en(bad[2]), link_new: en(fix[2]) }; });
    } else if (g.english) {
      evidence = g.english.map(([ver, o, f, pid]) => { const t = ctx.web.text[ver][o], m = (ctx.simEn[ver].mentions.get(o) || []).find(x => x[2] === pid && t.slice(x[0], x[1]) === f); if (!m) throw new Error(`독법 후보가 본문과 다름: ${ver} ${o} ${f}`); return { ...evidenceAt(ctx, pid, o, [[m[0], m[1]]], ver), now: [], link_now: en(pid) }; });
      affected = evidence.length; verses = evidence.map(x => x.osis); places = [...new Set(g.english.map(x => x[3]))];
    } else if (g.adds) {
      evidence = g.adds.map(([o, f, pid]) => { const h = findAll(ctx.web.text.krv[o], f)[0]; if (!h) throw new Error(`본문에 없는 표기: ${o} ${f}`); return evidenceAt(ctx, pid, o, [h]); });
      affected = evidence.length; change.added = affected; verses = evidence.map(x => x.osis); places = [...new Set(g.adds.map(x => x[2]))];
    } else if (g.english_adds) {
      evidence = g.english_adds.map(([ver, o, f, pid]) => { const i = ctx.web.text[ver][o].search(new RegExp(`\\b${f}\\b`)); if (i < 0) throw new Error(`본문에 없는 표기: ${ver} ${o} ${f}`); return evidenceAt(ctx, pid, o, [[i, i + f.length]], ver); });
      affected = evidence.length; verses = evidence.map(x => x.osis); places = [...new Set(g.english_adds.map(x => x[3]))];
      english = Object.fromEntries(['kjv', 'bsb'].map(v => [v, { removed: 0, added: g.english_adds.filter(x => x[0] === v).length }]));
    } else if (g.places) {
      const sp = g.places.flatMap(pid => spansOf(ctx.sim.mentions, pid).map(x => [pid, ...x]));
      affected = sp.length; verses = [...new Set(sp.map(x => x[1]))]; evidence = sp.slice(0, 3).map(([pid, o, s, e]) => evidenceAt(ctx, pid, o, [[s, e]]));
    } else if (g.marks) {
      const sp = Object.entries(g.marks).flatMap(([k, pids]) => { const [o, nth] = k.split('#'); return pids.flatMap(pid => spansOf(ctx.sim.mentions, pid).filter(x => x[0] === o).sort((a, b) => a[1] - b[1]).filter((_, i) => !nth || i + 1 === Number(nth)).map(x => [pid, ...x])); });
      affected = sp.length; verses = [...new Set(sp.map(x => x[1]))]; places = [...new Set(sp.map(x => x[0]))]; evidence = sp.slice(0, 3).map(([pid, o, s, e]) => ({ ...evidenceAt(ctx, pid, o, []), now: [[s, e]] }));      // 빼자는 자리
    }
    // 권하는 답을 사전의 꼴로도 적는다(사전으로 표현되는 묶음만). 규칙과 영어 파일의 묶음은 entries 가 없다
    const entries = {}, koOf = pid => entries[pid] ||= { cat: 'fix', conf: 1, en: en(pid), ko: ctx.info.get(pid).ko };
    if (g.act === 'ask' && g.propose.file.endsWith('places.ko.overrides.json') && g.rec !== '더하지 않는다') {
      if (g.marks) for (const [k, pids] of Object.entries(g.marks)) for (const pid of pids) (koOf(pid).skip ||= []).push(k);
      else if (g.adds) for (const [o, , pid] of g.adds) (koOf(pid).at ||= []).push(o);
      else for (const pid of g.places) entries[pid] = { cat: 'suppress', conf: 0, en: en(pid), ko: null, note: g.title };
    }
    push({ type: g.type, sub: g.sub, group: g.id, title: g.title, pid: places[0], en: places.map(en).slice(0, 6).join(', ') + (places.length > 6 ? ` 외 ${places.length - 6}곳` : ''), places, ko_now: null, ko_new: null, alt: [], mentions_now: affected, refs: verses.length,
      affected, change, ...(english ? { english } : {}), evidence, verses: [...new Set(verses)].sort((a, b) => ctx.verseKey(a) - ctx.verseKey(b)), proposal: { ...g.propose, entry: null, ...(g.rec ? { rec: g.rec } : {}), ...(Object.keys(entries).length ? { entries } : {}) }, confidence: g.conf, needs_decision: g.act === 'ask', reason: g.why, checked: '사람' });
  }

  out.sort((a, b) => b.affected - a.affected || b.mentions_now - a.mentions_now || TYPES.indexOf(a.type) - TYPES.indexOf(b.type) || (a.en < b.en ? -1 : 1));
  out.forEach((c, i) => { c.id = `D2-${String(i + 1).padStart(3, '0')}`; });
  const idOf = new Map(out.filter(c => ['오탐', '경계', '누락'].includes(c.type) && !c.group).map(c => [c.pid, c.id]));
  for (const c of out) if (c.other && idOf.has(c.other.pid)) c.proposal.with = idOf.get(c.other.pid);
  return { candidates: out, entries, T, F, P, diff, ties, coordOf, groupNumbers };
}

/** 화면에 표시되지 않는 장소들의 원인 분류 */
export function classifyHidden(ctx, R) {
  const entryOf = new Map(R.entries.map(e => [e.pid, e])), rows = [];
  for (const i of ctx.info.values()) {
    if (i.displayed) continue;
    const e = entryOf.get(i.id), verses = i.place.verses.length;
    const known = !i.ko || i.conf < ctx.MIN_CONF;                                            // Spike 08이 말한 "한국어 이름이 불확실해 빠진 곳"
    const cause = !verses ? '언급 절이 없음' : !i.place.chosen ? '원자료에 좌표가 없음' : e?.act === 'ask' ? '판정 필요' : e?.act === 'none' || !e || !e.ko ? '개역한글에 그 이름이 없음'
      : e.sub === '밀려남' ? '다른 장소의 틀린 표기가 자리를 차지' : e.sub === '신뢰도' ? '표기는 맞고 신뢰도만 낮음' : i.ko ? '자동 매핑이 틀림' : '한글 표기가 없음(본문에는 있음)';
    rows.push({ pid: i.id, en: i.en, known, cause, verses, kjv: R.F.kjv.mentions, solved: R.T.shown.has(i.id) });
  }
  return rows;
}

/** 세 역본의 지명 집합 비교. 짝 = (장소, 절) */
export function compareVersions(ctx, R) {
  const sets = (k, j, b) => {
    const K = pairsOf(k), J = pairsOf(j), B = pairsOf(b), all = new Set([...K, ...J, ...B]), by = {}, verses = new Set();
    for (const x of all) { const p = `${K.has(x) ? 'K' : '-'}${J.has(x) ? 'J' : '-'}${B.has(x) ? 'B' : '-'}`; (by[p] ||= []).push(x); if (p !== 'KJB') verses.add(x.split('|')[1]); }
    return { by, verses, K, J, B };
  };
  const before = sets(ctx.sim.mentions, ctx.simEn.kjv.mentions, ctx.simEn.bsb.mentions), items = sets(R.T.krv.mentions, R.T.kjv.mentions, R.T.bsb.mentions), after = sets(R.F.krv.mentions, R.F.kjv.mentions, R.F.bsb.mentions);
  const asks = new Set(R.entries.filter(e => e.act === 'ask').map(e => e.pid)), causes = { krv: {}, kjv: {}, bsb: {} }, rest = { krv: [], kjv: [], bsb: [] };
  const mark = (ver, cause) => { causes[ver][cause] = (causes[ver][cause] || 0) + 1; };
  for (const [ver, X] of [['krv', 'K'], ['kjv', 'J'], ['bsb', 'B']]) for (const p of Object.keys(before.by)) {
    if (p === 'KJB' || p.includes(X)) continue;
    for (const x of before.by[p]) {
      const [pid] = x.split('|');
      if (items[X].has(x)) mark(ver, '표기 항목으로 풀림');
      else if (after[X].has(x)) mark(ver, ver === 'krv' ? '`…인` 규칙으로 풀림' : '영어 별칭 규칙으로 풀림');
      else if (asks.has(pid)) mark(ver, '판정 필요');
      else if (R.F[ver].status.get(x) === 'overlap_lost') mark(ver, '더 긴 이름이나 같은 이름에 자리를 내줌');
      else if (![items.K, items.J, items.B].some(s => s.has(x))) mark(ver, '반영하면 세 역본 모두 표시하지 않음');
      else { mark(ver, '그 역본의 본문이 그 이름을 쓰지 않음'); rest[ver].push(x); }
    }
  }
  const size = s => Object.fromEntries(Object.entries(s.by).map(([k, v]) => [k, v.length]));
  return { before: size(before), items: size(items), after: size(after), verses: [before.verses.size, items.verses.size, after.verses.size], causes, rest };
}

/** 원자료의 절 목록 밖에 그어진 밑줄. 셋 다 0이어야 한다. */
export function outsideSource(ctx) {
  const out = {};
  for (const ver of ['krv', 'kjv', 'bsb']) { let n = 0; for (const [osis, ms] of Object.entries(ctx.web.mentions[ver])) for (const m of ms) if (!ctx.info.get(m.p)?.verseMap.has(osis)) n++; out[ver] = n; }
  return out;
}
export { count, pairsOf, spansOf, NAMED_MIN };
