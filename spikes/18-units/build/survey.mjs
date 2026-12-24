// 어휘 전수 조사: 개역한글에서 단위 낱말 후보를 찾고, 같은 절의 KJV·BSB에서 원어 단위의 근거를 모은다.
// 근거가 없는 후보는 표시하지 않는다(오탐 규칙). 원본(data/raw/)이 있어야 돈다.
//   node spikes/18-units/build/survey.mjs        낱말별 횟수
//   node spikes/18-units/build/survey.mjs -v     근거가 없는 절과, 한글 낱말이 영어 근거보다 많은 절까지
import { parseUsfx, RAW } from './usfx.mjs';
import { loadVersion } from './bible.mjs';
import { FORMS } from '../dict/forms.mjs';

const count = (re, s) => (s.match(new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g')) || []).length;

export function loadAll() {
  return { krv: loadVersion('krv'), kjv: parseUsfx(RAW.kjv), bsb: parseUsfx(RAW.bsb) };
}

// 한 절에서 한 꼴의 근거를 센다. strong: KJV의 Strong 번호 수, kjv·bsb: 영어 낱말 수
export function evidence(form, ref, all) {
  const kj = all.kjv.get(ref), bs = all.bsb.get(ref);
  return {
    strong: kj && form.strong ? kj.words.filter(w => form.strong.includes(w.strong)).length : 0,
    kjv: kj && form.kjv ? count(form.kjv, kj.text) : 0,
    bsb: bs && form.bsb ? count(form.bsb, bs.text) : 0,
  };
}

// 본문 글자만으로 찾은 후보. 근거는 아직 보지 않는다. [{ form, ref, n, s, e, word }] (n: 그 절에서 그 꼴의 몇 번째인지)
export function findForms(krv, forms = FORMS) {
  const out = [];
  for (const [ref, verse] of krv) {
    const book = ref.split('.')[0];
    for (const form of forms) {
      if (form.only && !form.only.includes(ref)) continue;
      if (form.books && !form.books.includes(book)) continue;
      let n = 0;
      for (const m of verse.text.matchAll(form.re)) out.push({ form, ref, n: n++, s: m.index, e: m.index + m[0].length, word: m[0] });
    }
  }
  return out;
}

// 후보에 근거와 판정을 붙인다. ok 가 참인 것만 표시한다.
// strict·only 꼴은 Strong 번호가 있어야 한다. 다만 KJV·BSB가 함께 보충한 단위(겔 43:16의 척처럼)는 받는다.
export function findCandidates(all, forms = FORMS) {
  const cache = new Map();
  return findForms(all.krv, forms).map(c => {
    const key = `${c.form.id}|${c.ref}`;
    if (!cache.has(key)) cache.set(key, evidence(c.form, c.ref, all));
    const ev = cache.get(key), f = c.form;
    let why = '';
    if (f.except?.includes(c.ref)) why = '제외';
    else if (f.allow?.[c.ref]) why = '';
    else if (f.strong && (f.strict || f.only) ? !(ev.strong > 0 || (ev.kjv > 0 && ev.bsb > 0)) : !(ev.strong + ev.kjv + ev.bsb > 0)) why = '근거 없음';
    return { ...c, ev, ok: !why, why };
  });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const all = loadAll();
  const byForm = new Map(FORMS.map(f => [f.id, { ok: 0, verses: new Map(), no: [], over: [] }]));
  for (const c of findCandidates(all)) {
    const g = byForm.get(c.form.id);
    if (c.ok) { g.ok++; g.verses.set(c.ref, { n: (g.verses.get(c.ref)?.n || 0) + 1, ev: c.ev }); } else g.no.push(`${c.ref}(${c.why})`);
  }
  for (const [id, g] of byForm) {
    for (const [ref, { n, ev }] of g.verses) { const max = Math.max(ev.strong, ev.kjv, ev.bsb); if (n > max) g.over.push(`${ref}(${n}>${max})`); }
    console.log(`${id}\t표시 ${g.ok}회 ${g.verses.size}절\t뺀 후보 ${g.no.length}\t영어보다 많은 절 ${g.over.length}`);
    if (process.argv.includes('-v')) {
      if (g.no.length) console.log('   뺀 후보: ' + [...new Set(g.no)].join(' '));
      if (g.over.length) console.log('   영어보다 많은 절: ' + g.over.join(' '));
    }
  }
}
