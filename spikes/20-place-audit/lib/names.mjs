// 장소마다 "원자료가 아는 이름"을 모은다.
//   OpenBible: friendly_id, translation_name_counts(영어 10개 번역의 표기와 횟수)
//   TIPNR    : 연결된 표제어의 번역 표기(ESV·KJV·NIV)와 원어 표기
//   alt_names_en.json (Spike 08 수동 보충)
// 그리고 절마다 "그 절에 나오는 다른 고유명사"(사람·장소)를 찾을 수 있게 TIPNR 색인을 만든다.
import { baseName, refForms, heUnits, grUnits, enUnits, koUnits, unitSim, consonantCount } from './translit.mjs';
import { JOSA, JOSA_OK } from './rules.mjs';

const tipnrName = key => key.split('@')[0].replace(/_/g, ' ');
// TIPNR 표제 열쇠는 'Zoar@Gen.13.10-Jer' 처럼 끝에 '-마지막 책'이 붙는다. OpenBible 의 연결값에는 없다.
export const tipnrBase = key => key.replace(/(@[1-3]?[A-Za-z]+\.\d+\.\d+)-[A-Za-z0-9]+$/, '$1');

/** TIPNR 레코드 색인. { byKey, byVerse(osis → [{rec, sub}]), byName(lower name → [rec]) } */
export function indexTipnr(tipnr) {
  const byKey = new Map(), byVerse = new Map(), byName = new Map();
  for (const rec of tipnr) {
    byKey.set(rec.key, rec);
    if (!byKey.has(tipnrBase(rec.key))) byKey.set(tipnrBase(rec.key), rec);
    const nm = tipnrName(rec.key).toLowerCase();
    if (!byName.has(nm)) byName.set(nm, []);
    byName.get(nm).push(rec);
    rec.verseSet = new Set();
    for (const sub of rec.subs) {
      for (const [osis] of sub.refs) {
        rec.verseSet.add(osis);
        if (!byVerse.has(osis)) byVerse.set(osis, []);
        byVerse.get(osis).push({ rec, sub });
      }
    }
  }
  return { byKey, byVerse, byName };
}

/**
 * OpenBible 장소 → TIPNR 레코드들.
 * 1) linked_data 의 id/ids 가 그대로 있으면 그것.
 * 2) 없거나 판이 달라 못 찾으면(TIPNR 은 표제 절이 판마다 바뀐다) 같은 이름의 PLACE 레코드 가운데
 *    절이 가장 많이 겹치는 것(1절 이상). 이 경우 how = 'name+verse'.
 */
export function linkTipnr(place, tix) {
  const out = [];
  const seen = new Set();
  const verses = new Set(place.verses.map(v => v.osis));
  const overlap = rec => { let n = 0; for (const v of rec.verseSet) if (verses.has(v)) n++; return n; };
  for (const id of place.tipnrIds) {
    const rec = tix.byKey.get(id);
    if (rec) { if (!seen.has(rec.key)) { seen.add(rec.key); out.push({ rec, how: 'id' }); } continue; }
    const cands = (tix.byName.get(tipnrName(id).toLowerCase()) || []).filter(r => r.kind !== 'PERSON');
    let best = null, bestN = 0;
    for (const r of cands) { const n = overlap(r); if (n > bestN) { best = r; bestN = n; } }
    if (best && !seen.has(best.key)) { seen.add(best.key); out.push({ rec: best, how: 'name+verse' }); }
  }
  if (!out.length) {
    const names = new Set([baseName(place.en).toLowerCase(), ...Object.keys(place.names).map(n => n.toLowerCase())]);
    let best = null, bestN = 0;
    for (const nm of names) for (const r of tix.byName.get(nm) || []) {
      if (r.kind === 'PERSON') continue;
      const n = overlap(r);
      if (n > bestN) { best = r; bestN = n; }
    }
    if (best) out.push({ rec: best, how: 'name+verse' });
  }
  return out;
}

const isHebrew = s => /[\u05d0-\u05ea]/.test(s);
const isGreek = s => /[\u0370-\u03ff\u1f00-\u1fff]/.test(s);

/**
 * 장소의 대조용 이름 목록.
 * [{ text, units, src:'openbible'|'tipnr'|'alt'|'orig', count, part }]
 */
export function placeForms(place, links, altEn) {
  const forms = [];
  const seen = new Set();
  const add = (name, src, count = 0) => {
    for (const f of refForms(name)) {
      const key = f.units.join('') + (f.part ? '~' : '');
      if (seen.has(key)) continue;
      seen.add(key);
      forms.push({ ...f, src, count });
    }
  };
  add(place.en, 'openbible', 1e9);
  for (const [name, count] of Object.entries(place.names).sort((a, b) => b[1] - a[1])) add(name, 'openbible', count);
  const alt = (altEn && altEn[place.id]) || {};
  for (const name of [...(alt.names || []), ...(alt.names_cs || [])]) add(name, 'alt');
  for (const { rec } of links || []) {
    add(tipnrName(rec.key), 'tipnr');
    for (const sub of rec.subs) {
      for (const f of sub.forms) add(f, 'tipnr');
      if (sub.orig) {
        const greek = isGreek(sub.orig);
        const units = isHebrew(sub.orig) ? heUnits(sub.orig) : greek ? grUnits(sub.orig) : [];
        const key = units.join('');
        if (units.length >= 2 && consonantCount(units) >= 1 && !seen.has(key)) {
          seen.add(key);
          // 헬라어는 모음이 적혀 있어 조사 판정(raw)에도 쓸 수 있다. 히브리어는 자음 뼈대뿐이라 쓰지 않는다.
          forms.push({ label: 'orig', text: sub.orig, units, raw: greek ? grUnits(sub.orig, true) : null, part: false, src: 'orig', count: 0, generics: [] });
        }
      }
    }
  }
  return forms;
}

/** TIPNR 레코드 하나(또는 하위 표제)의 대조용 이름. */
export function tipnrForms(rec, sub) {
  const forms = [];
  const seen = new Set();
  const add = name => { for (const f of refForms(name)) { const k = f.units.join(''); if (!f.part && !seen.has(k)) { seen.add(k); forms.push(f); } } };
  add(tipnrName(rec.key));
  for (const s of sub ? [sub] : rec.subs) for (const f of s.forms) add(f);
  return forms;
}

// 지명 뒤에 붙는 보통명사(한글). 표기에서 떼어 이름 부분만 대조할 때 쓴다.
export const KO_GENERIC = ['골짜기', '산지', '광야', '바다', '시내', '평지', '고개', '수풀', '언덕', '동산', '성읍', '지방', '망대',
  '우물', '바위', '비탈', '나루', '어귀', '저자', '물가', '산', '강', '성', '땅', '못', '샘', '굴', '문', '해', '길', '들', '곡', '섬', '돌'];

/**
 * 한글 표기에서 이름 부분의 후보들. 표기 그대로, 보통명사 꼬리를 뗀 것, 띄어 쓴 낱말 각각.
 * '바산의 산' → ['바산의 산', '바산'], '소렉 골짜기' → ['소렉 골짜기', '소렉']
 */
export function koCores(ko) {
  const out = new Set([ko]);
  const compact = ko.replace(/\s+/g, '');
  out.add(compact);
  for (const g of KO_GENERIC) {
    if (ko.endsWith(g) && ko.length > g.length) {
      let core = ko.slice(0, -g.length).trim();
      if (core.endsWith('의') && core.length > 2) out.add(core.slice(0, -1).trim());
      if (core.length >= 1) out.add(core);
    }
  }
  return [...out].filter(Boolean);
}

/** 표기 끝에서 조사 하나(또는 이어진 조사)를 뗀 후보들. 원형은 포함하지 않는다. */
export function josaStems(ko) {
  const out = new Set();
  const all = [...new Set([...JOSA, ...JOSA_OK])].sort((a, b) => b.length - a.length);
  const walk = (s, depth) => {
    for (const j of all) {
      if (s.endsWith(j) && s.length - j.length >= 1) {
        const stem = s.slice(0, -j.length);
        if (!out.has(stem)) { out.add(stem); if (depth < 2) walk(stem, depth + 1); }
      }
    }
  };
  walk(ko, 0);
  return [...out];
}

/** 한글 표기 하나와 이름 목록의 최고 닮음. 보통명사 꼬리를 뗀 형태도 본다. { sim, ref, core } */
export function nameSim(ko, forms, { allowPieces = false, noOrig = false } = {}) {
  let best = { sim: 0, ref: null, core: ko, src: null };
  for (const core of koCores(ko)) {
    const ku = koUnits(core);
    if (!ku.length) continue;
    for (const f of forms) {
      if (f.part && !allowPieces) continue;
      if (noOrig && f.src === 'orig') continue;
      let s = unitSim(f.units, ku);
      if (f.src === 'orig') s *= 0.97;          // 원어 뼈대 대조는 모음을 못 본다 — 영문 표기보다 조금 낮게 친다
      if (s > best.sim) best = { sim: s, ref: f.text, core, src: f.src };
    }
  }
  return best;
}

/**
 * 표기 끝의 조사 오염 판정.
 * 조사를 뗀 형태가 이름과 "더 잘" 맞으면 그 형태를 돌려준다. 아니면 null.
 */
export function josaContaminated(ko, forms) {
  const full = rawSim(ko, forms);
  const gain = Math.min(0.03, 0.3 / koUnits(ko, true).length);     // 긴 이름은 조사 하나의 몫이 작다(라마다임소빔에)
  let best = null;
  for (const stem of josaStems(ko)) {
    const s = rawSim(stem, forms);
    if (s.sim >= 0.8 && s.sim >= full.sim + gain && (!best || s.sim > best.sim || (s.sim === best.sim && stem.length > best.stem.length))) {
      best = { stem, sim: s.sim, ref: s.ref, josa: ko.slice(stem.length), full: full.sim };
    }
  }
  return best;
}

/** 모음 이어짐을 접지 않고 잰 닮음 (조사 판정·동점 가리기). */
export function rawSim(ko, forms) {
  let best = { sim: 0, ref: null };
  for (const core of koCores(ko)) {
    const ku = koUnits(core, true);
    for (const f of forms) {
      if (f.part || !f.raw) continue;
      const s = unitSim(f.raw, ku);
      if (s > best.sim) best = { sim: s, ref: f.text };
    }
  }
  return best;
}
