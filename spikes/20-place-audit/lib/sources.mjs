// 입력 읽기. 아무것도 쓰지 않는다.
//   web/data            — 배포된 세 역본의 장 파일(mentions), places.json, place-refs.json, index.json
//   data/derived        — places.ko.json, places.ko.overrides.json, alt_names_en.json
//   data/raw (git 밖)   — OpenBible ancient.jsonl, STEPBible TIPNR.txt
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

export const VERSIONS = ['krv', 'kjv', 'bsb'];
const readJSON = path => JSON.parse(readFileSync(path, 'utf8'));

/** web/data 의 세 역본. { index, places, placeRefs, text:{ver:{osis:본문}}, mentions:{ver:{osis:[{s,e,p}]}} } */
export function loadWeb(root) {
  const base = join(root, 'web', 'data');
  const index = readJSON(join(base, 'index.json'));
  const places = readJSON(join(base, 'places.json'));
  const placeRefs = readJSON(join(base, 'place-refs.json'));
  const text = {}, mentions = {};
  for (const ver of VERSIONS) {
    text[ver] = {}; mentions[ver] = {};
    for (const book of index.books) {
      for (let ch = 1; ch <= book.chapters; ch++) {
        const data = readJSON(join(base, ver, 'books', book.id, `${ch}.json`));
        for (const v of data.verses) {
          const osis = `${book.id}.${ch}.${v.v}`;
          text[ver][osis] = v.text;
          if (v.mentions && v.mentions.length) mentions[ver][osis] = v.mentions;
        }
      }
    }
  }
  const abbr = Object.fromEntries(index.books.map(b => [b.id, b.abbr]));
  const bookOrder = Object.fromEntries(index.books.map((b, i) => [b.id, i]));
  return { index, places, placeRefs, text, mentions, abbr, bookOrder };
}

export function loadDerived(root) {
  const base = join(root, 'data', 'derived');
  return {
    auto: readJSON(join(base, 'places.ko.json')),
    overrides: readJSON(join(base, 'places.ko.overrides.json')),
    altEn: existsSync(join(base, 'alt_names_en.json')) ? readJSON(join(base, 'alt_names_en.json')) : {},
  };
}

const SRC_TIPNR = 's3b25cf';
const stripTags = s => (s || '').replace(/<[^>]+>/g, '');

/**
 * OpenBible ancient.jsonl → Map(id → 장소).
 * 좌표는 build.py load_openbible() 과 같은 규칙으로 고른다(검증 대상이므로 그대로 옮겼다):
 * identification 마다 lonlat 이 있는 첫 resolution, 키 (vote_average, time_total) 가 가장 큰 것.
 */
export function loadOpenBible(rawDir) {
  const path = join(rawDir, 'openbible', 'ancient.jsonl');
  const out = new Map();
  for (const line of readFileSync(path, 'utf8').split('\n')) {
    if (!line.trim()) continue;
    const d = JSON.parse(line);
    const idents = (d.identifications || []).map((ident, i) => {
      const sc = ident.score || {};
      const res = (ident.resolutions || []).map(r => ({
        lonlat: r.lonlat ? r.lonlat.split(',').map(Number) : null,
        lonlatType: r.lonlat_type || null, type: r.type || null, special: r.special || null,
        bestPath: r.best_path_score ?? null, bestTime: r.best_time_score ?? null,
        desc: stripTags(r.description),
      }));
      return {
        i, source: ident.id_source, special: ident.special || null, modifier: ident.modifier || null,
        desc: stripTags(ident.description), types: ident.types || [],
        voteAverage: sc.vote_average || 0, voteTotal: sc.vote_total || 0, voteCount: sc.vote_count || 0,
        timeTotal: sc.time_total || 0, tags: ident.tags || null, res,
      };
    });
    // build.py 와 같은 선택
    let chosen = null, bestKey = null;
    for (const ident of idents) {
      const key = [ident.voteAverage, ident.timeTotal];
      const r = ident.res.find(x => x.lonlat);
      if (!r) continue;
      if (bestKey === null || key[0] > bestKey[0] || (key[0] === bestKey[0] && key[1] > bestKey[1])) {
        bestKey = key; chosen = { ident: ident.i, lon: r.lonlat[0], lat: r.lonlat[1], lonlatType: r.lonlatType };
      }
    }
    const ld = (d.linked_data || {})[SRC_TIPNR] || {};
    const tipnrIds = [...(ld.id ? [ld.id] : []), ...(ld.ids || [])];
    out.set(d.id, {
      id: d.id, en: d.friendly_id || d.url_slug, types: d.types || [],
      article: d.preceding_article || '',
      names: d.translation_name_counts || {},
      verses: (d.verses || []).map(v => ({
        osis: v.osis, translations: v.translations || [], inst: v.instance_types || {},
        altVerses: v.alternate_verses || null, altRoots: v.alternate_roots || null,
      })),
      idents, chosen, tipnrIds,
    });
  }
  return out;
}

// TIPNR 책 약어 → OSIS (spikes/00-ko-place-mapping/build_places.py 와 같은 표)
const TIPNR2OSIS = {
  Gen: 'Gen', Exo: 'Exod', Lev: 'Lev', Num: 'Num', Deu: 'Deut', Jos: 'Josh', Jdg: 'Judg', Rut: 'Ruth',
  '1Sa': '1Sam', '2Sa': '2Sam', '1Ki': '1Kgs', '2Ki': '2Kgs', '1Ch': '1Chr', '2Ch': '2Chr', Ezr: 'Ezra',
  Neh: 'Neh', Est: 'Esth', Job: 'Job', Psa: 'Ps', Pro: 'Prov', Ecc: 'Eccl', Sng: 'Song', Isa: 'Isa',
  Jer: 'Jer', Lam: 'Lam', Ezk: 'Ezek', Dan: 'Dan', Hos: 'Hos', Jol: 'Joel', Amo: 'Amos', Oba: 'Obad',
  Jon: 'Jonah', Mic: 'Mic', Nam: 'Nah', Hab: 'Hab', Zep: 'Zeph', Hag: 'Hag', Zec: 'Zech', Mal: 'Mal',
  Mat: 'Matt', Mrk: 'Mark', Luk: 'Luke', Jhn: 'John', Act: 'Acts', Rom: 'Rom', '1Co': '1Cor', '2Co': '2Cor',
  Gal: 'Gal', Eph: 'Eph', Php: 'Phil', Col: 'Col', '1Th': '1Thess', '2Th': '2Thess', '1Ti': '1Tim',
  '2Ti': '2Tim', Tit: 'Titus', Phm: 'Phlm', Heb: 'Heb', Jas: 'Jas', '1Pe': '1Pet', '2Pe': '2Pet',
  '1Jn': '1John', '2Jn': '2John', '3Jn': '3John', Jud: 'Jude', Rev: 'Rev',
};
const TIPNR_REF = /^([1-3]?[A-Za-z]{2,3})\.(\d+)\.(\d+)([a-z]?)$/;
const TIPNR_VERSIONS = /\s*=\s*[A-Za-z,;\s]+$/;

/**
 * TIPNR 의 '번역된 이름' 칸을 표기 목록으로 편다 (spikes/08-versions/versions.py _tipnr_forms 와 같다).
 * 'Kiriath-jearim =ESV; Kirjath-jearim =KJV' → ['Kiriath-jearim', 'Kirjath-jearim']
 */
export function tipnrForms(raw) {
  const out = [];
  for (const piece of (raw || '').split(';')) {
    const p = piece.trim().replace(TIPNR_VERSIONS, '').replace(/\//g, '').trim();
    if (!p) continue;
    const m = p.match(/^\((.+?)\s?\)(.+)$/);
    if (m) { out.push(`${m[1]} ${m[2]}`.trim()); out.push(m[2].trim()); }
    else for (const q of p.split(',')) if (q.trim()) out.push(q.trim());
  }
  return out;
}

/**
 * TIPNR.txt → [{ kind:'PERSON'|'PLACE'|'OTHER', key, name, subs:[{label, uname, orig, forms:[영문], refs:[[osis, 접미]]}] }]
 * kind: PERSON(s) → PERSON, PLACE, PLACE+PERSON → PLACE, OTHER.
 */
export function parseTipnr(text) {
  const recs = [];
  let cur = null;
  for (const raw of text.replace(/^\ufeff/, '').split('\n')) {
    const line = raw.replace(/\r$/, '');
    if (line.startsWith('$==========')) {
      cur = { kindRaw: line.slice('$=========='.length).trim(), head: null, subs: [] };
      recs.push(cur);
      continue;
    }
    if (!cur) continue;
    if (cur.head === null) { if (line.trim()) cur.head = line.split('\t'); continue; }
    if (!line.startsWith('–')) continue;
    const f = line.split('\t');
    const label = f[0].replace(/^–\s*/, '').trim();
    if (label === 'Total' || f.length < 5) continue;
    const refs = [];
    for (const ref of f[4].split(';')) {
      const m = ref.trim().match(TIPNR_REF);
      if (m && TIPNR2OSIS[m[1]]) refs.push([`${TIPNR2OSIS[m[1]]}.${Number(m[2])}.${Number(m[3])}`, m[4]]);
    }
    const strong = (f[2] || '').trim();
    const eq = strong.lastIndexOf('=');
    cur.subs.push({
      label, uname: (f[1] || '').trim(), orig: eq >= 0 ? strong.slice(eq + 1).trim() : '',
      strong: strong.split('«')[0], rawName: f[3], forms: tipnrForms(f[3]), refs,
    });
  }
  const out = [];
  for (const r of recs) {
    if (!r.head || !r.subs.length) continue;
    const first = r.head[0] || '';
    if (!/^[^\t=]+@/.test(first)) continue;
    const key = first.split('=')[0].trim();
    const kind = r.kindRaw.startsWith('PERSON') ? 'PERSON' : r.kindRaw.startsWith('PLACE') ? 'PLACE'
      : r.kindRaw.startsWith('OTHER') ? 'OTHER' : null;
    if (!kind) continue;
    out.push({ kind, key, name: key.split('@')[0].replace(/_/g, ' '), desc: (r.head[1] || '').trim(), subs: r.subs });
  }
  return out;
}

export function loadTipnr(rawDir) {
  return parseTipnr(readFileSync(join(rawDir, 'stepbible', 'TIPNR.txt'), 'utf8'));
}
