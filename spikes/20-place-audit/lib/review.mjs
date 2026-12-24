// 기계의 제안 위에 사람의 판단(review.json)을 얹어 "이 장소의 표기를 이렇게 바꾸자"는 항목을 만든다.
// 항목으로 임시 사전을 만들어 밑줄을 다시 그어 보면, 반영했을 때 무엇이 몇 개 바뀌는지 셀 수 있다.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { applyOverrides, simulate, findAll } from './rules.mjs';
import { simulateEn } from './english.mjs';
import { judgeKo, propose } from './detect.mjs';

export const loadReview = root => JSON.parse(readFileSync(join(root, 'spikes/20-place-audit/review.json'), 'utf8'));

/** 지금 표기에서 새 표기로 갈 때 무엇이 잘못이었는지. { type, sub } — 고칠 것이 없으면 null */
export function classify(info, verdict, r, ko, alt) {
  if (!info.displayed) {
    if (r?.act === 'none' || !ko) return null;
    // 표기도 신뢰도도 멀쩡한데 다른 장소의 틀린 표기에 자리를 빼앗겨 사라진 곳
    if (info.ko === ko && !(alt || []).length && (info.conf || 0) >= 0.6) return { type: '누락', sub: '밀려남' };
    if (info.ko === ko && (info.conf || 0) < 0.6) return { type: '누락', sub: '신뢰도' };
    return { type: '누락', sub: '매핑 없음' };
  }
  if (r?.act === 'none') return { type: '오탐', sub: '이름 없음' };
  if (r?.act === 'alt') return ko && r.boundary ? { type: '경계', sub: '이름 일부' } : (alt || []).length ? { type: '누락', sub: '표기 이형' } : r.at ? { type: '누락', sub: '절 목록 차이' } : { type: '오탐', sub: '사람·방향' };
  if (ko && info.ko && ko !== info.ko && info.ko.startsWith(ko)) return { type: '경계', sub: '조사 포함' };
  if (r?.boundary) return { type: '경계', sub: '이름 일부' };
  if (verdict === 'josa') return { type: '경계', sub: '조사 포함' };
  if (ko && info.ko && ko !== info.ko && (ko.startsWith(info.ko) || ko.endsWith(info.ko))) return { type: '경계', sub: '이름 일부' };
  return { type: '오탐', sub: '다른 낱말' };
}

/** 장소마다 항목 하나. act: fix | alt | none | ok | ask */
export function buildEntries(ctx, review) {
  const out = [];
  for (const info of ctx.info.values()) {
    const r = review.places[info.id];
    const ok = review.confirmed[info.id];
    if (!r && !ok) continue;
    const verdict = judgeKo(info);
    let ko = r ? (r.ko ?? (r.act === 'alt' || r.act === 'ok' || r.act === 'ask' ? info.ko : null)) : null, alt = r?.alt || [];
    let auto = null;
    if (!r) { auto = propose(ctx, info); ko = auto.ko; alt = auto.alt; }
    if (r?.act === 'none') ko = null;
    const act = r ? r.act : 'fix';
    const cls = act === 'ok' ? null : classify(info, verdict.verdict, r, ko, alt);
    out.push({ pid: info.id, en: info.en, info, verdict, act, ko, alt, skip: r?.skip || [], at: r?.at || [], conf: r?.conf || (act === 'none' ? '상' : ok ? '상' : '중'), why: r?.why || '', human: Boolean(r), rec: r?.rec || null, verses: r?.verses || null, ...(r?.type ? { type: r.type, sub: r.sub } : cls || { type: null, sub: null }) });
  }
  return out;
}

/** 제안한 항목이 사전에 이미 그대로 들어 있는가. 반영한 뒤 다시 점검하면 이런 항목은 후보에서 빠진다. */
export function applied(e, override) {
  if (e.act === 'ask') return false;
  if (!override) return Boolean(e.info?.displayed && e.ko === e.info.ko && !e.alt.length && !e.skip.length && !e.at.length);   // 가려져 있던 맞는 표기가 드러난 곳
  if (e.ko === null) return override.ko === null;
  const same = (a, b) => JSON.stringify(a || []) === JSON.stringify(b || []);
  return override.ko === e.ko && same(e.alt, override.alt) && same(e.skip, override.skip) && same(e.at, override.at);
}

/**
 * 지금은 다른 장소의 틀린 표기에 가려 보이지 않지만, 그것을 고치면 드러나는 틀린 표기.
 * 드러난 표기가 맞는 이름의 자리까지 빼앗으므로 함께 빼야 한다. [{ e, spans:[[osis, s, e]] }]
 */
export function surfacing(ctx, entries, overrides) {
  const hidden = entries.filter(e => e.act === 'none' && !e.info.displayed && !ctx.der.overrides[e.pid] && e.info.ko);
  const bare = { ...overrides };
  for (const e of hidden) delete bare[e.pid];
  const { mentions } = trial(ctx, bare).krv, out = [];
  for (const e of hidden) {
    const spans = [];
    for (const [osis, ms] of mentions) for (const m of ms) if (m[2] === e.pid) spans.push([osis, m[0], m[1]]);
    if (spans.length) out.push({ e, spans });
  }
  return out;
}

/** 판정이 필요한 곳의 지금 표기가 틀렸는가. 그렇다면 판정과 상관없이 지금의 밑줄은 빼야 한다. */
export const wrongNow = e => e.act === 'ask' && e.info.displayed && ['wrong', 'josa'].includes(e.verdict.verdict);

/** 항목 → 임시 사전. 판정이 필요한 곳은 지금 표기가 틀렸으면 비워 두고, 맞으면 그대로 둔다. */
export function trialOverrides(ctx, entries) {
  const o = { ...ctx.der.overrides };
  for (const e of entries) {
    if (e.act === 'ok') continue;
    if (e.act === 'ask') { if (wrongNow(e)) o[e.pid] = { cat: 'suppress', conf: 0, ko: null }; continue; }
    if (e.ko === null) { o[e.pid] = { cat: 'suppress', conf: 0, ko: null }; continue; }
    o[e.pid] = { cat: 'fix', conf: 1, ko: e.ko, ...(e.alt.length ? { alt: e.alt } : {}), ...(e.skip.length ? { skip: e.skip } : {}), ...(e.at.length ? { at: e.at } : {}) };
  }
  return o;
}

/**
 * 판정이 필요한 항목의 두 갈래. { rec: 권하는 답, other: 다르게 정한다면 } — null 은 "지금 그대로".
 *   hide 표시하지 않는다 · skip 정해진 절만 뺀다 · keep 지금 그대로 둔다 · show 표시한다
 */
export function askSpecs(e) {
  const i = e.info, shown = { ko: e.ko ?? i.ko, alt: e.alt, skip: e.skip }, less = { ko: i.ko, alt: [], skip: e.verses || [] };
  if (e.rec === 'hide') return { rec: i.displayed ? { ko: null } : null, other: i.displayed && shown.ko === i.ko && !shown.alt.length ? null : shown };
  if (e.rec === 'skip') return { rec: less, other: null };
  if (e.rec === 'keep') return { rec: null, other: e.alt.length ? shown : less };
  return { rec: shown, other: null };
}

/** 항목 → 사전의 꼴 */
export const asOverride = spec => (spec.ko === null ? { cat: 'suppress', conf: 0, ko: null }
  : { cat: 'fix', conf: 1, ko: spec.ko, ...(spec.alt?.length ? { alt: spec.alt } : {}), ...(spec.skip?.length ? { skip: spec.skip } : {}) });

/** 임시 사전으로 세 역본의 밑줄을 다시 긋는다. */
export function trial(ctx, overrides, opts = {}) {
  const { koMap, oneSyl } = applyOverrides(ctx.der.auto, overrides);
  const krv = simulate(ctx.web.text.krv, ctx.simPlaces, koMap, oneSyl, { useAlt: true, ...opts });
  const shown = new Set(); for (const ms of krv.mentions.values()) for (const m of ms) shown.add(m[2]);
  const en = {};
  for (const ver of ['kjv', 'bsb']) en[ver] = simulateEn(ctx.web.text[ver], [...shown], ctx.ob, ctx.enNames, { ownFirst: opts.ownFirst, byVerse: ctx.byVerse });
  return { krv, kjv: en.kjv, bsb: en.bsb, shown, koMap };
}

const keySet = mentions => { const m = new Map(); for (const [osis, ms] of mentions) for (const [s, e, p] of ms) { if (!m.has(p)) m.set(p, new Set()); m.get(p).add(`${osis}:${s}:${e}`); } return m; };

/** 두 밑줄 묶음의 차이를 장소별로. Map pid → { removed, added, widened } — widened: 같은 자리에서 길이만 바뀐 것 */
export function diffByPlace(before, after) {
  const a = keySet(before), b = keySet(after), out = new Map();
  for (const pid of new Set([...a.keys(), ...b.keys()])) {
    const x = a.get(pid) || new Set(), y = b.get(pid) || new Set();
    const rem = [...x].filter(k => !y.has(k)), add = [...y].filter(k => !x.has(k));
    if (!rem.length && !add.length) continue;
    // 겹치는 자리끼리 짝지어 "길이만 바뀜"으로 센다
    const parse = k => { const [o, s, e] = k.split(':'); return { k, o, s: +s, e: +e }; };
    const R = rem.map(parse), A = add.map(parse); let widened = 0;
    for (const r of [...R]) { const m = A.find(q => q.o === r.o && q.s < r.e && r.s < q.e); if (m) { widened++; R.splice(R.indexOf(r), 1); A.splice(A.indexOf(m), 1); } }
    out.set(pid, { removed: R.length, added: A.length, widened, removedKeys: R.map(r => r.k), addedKeys: A.map(r => r.k) });
  }
  return out;
}

/** 제안한 표기마다 실제로 근거 절에 나오는지 확인한다. 못 찾은 것 목록을 돌려준다. */
export function unseenForms(ctx, entries) {
  const bad = [];
  for (const e of entries) {
    if (!e.ko || e.act === 'ok') continue;
    for (const f of [e.ko, ...e.alt]) {
      const at = e.info.place.verses.filter(v => { const t = ctx.web.text.krv[v.osis]; return t !== undefined && (findAll(t, f).length || (f.length === 1 && t.includes(f))); }).map(v => v.osis);
      if (!at.length) bad.push({ en: e.en, pid: e.pid, form: f });
    }
  }
  return bad;
}
