// 점검에 쓰는 모든 것을 한 번에 읽어 묶는다. 읽기만 한다.
import { loadWeb, loadDerived, loadOpenBible, loadTipnr, VERSIONS } from './sources.mjs';
import { applyOverrides, simulate, MIN_CONF } from './rules.mjs';
import { indexTipnr, linkTipnr, placeForms } from './names.mjs';
import { expectedGenerics } from './search.mjs';

export function buildContext({ root, rawDir }) {
  const web = loadWeb(root);
  const der = loadDerived(root);
  const ob = loadOpenBible(rawDir);
  const tipnr = loadTipnr(rawDir);
  const tix = indexTipnr(tipnr);
  const { koMap, suppressed, oneSyl } = applyOverrides(der.auto, der.overrides);
  const simPlaces = [...ob.values()].map(p => ({ id: p.id, verses: p.verses.map(v => v.osis), hasCoord: !!p.chosen }));
  const sim = simulate(web.text.krv, simPlaces, koMap, oneSyl);

  // 재현 확인: 옮겨 온 규칙이 배포된 mentions 와 한 절도 다르지 않아야 한다.
  // (Spike 11 build.mjs 가 삿 15·16장의 두 오버라이드를 장 파일에 따로 반영했으므로 그 뒤의 web/data 와 맞춘다.)
  let diffVerses = 0, total = 0;
  const refs = new Set([...sim.mentions.keys(), ...Object.keys(web.mentions.krv)]);
  for (const r of refs) {
    const a = (sim.mentions.get(r) || []).map(m => m.join(',')).join(';');
    const b = (web.mentions.krv[r] || []).map(m => `${m.s},${m.e},${m.p}`).join(';');
    total += (sim.mentions.get(r) || []).length;
    if (a !== b) diffVerses++;
  }

  const byVerse = new Map();       // osis → [pid] (OpenBible 절 목록)
  const info = new Map();          // pid → 장소 정보
  for (const p of ob.values()) {
    for (const v of p.verses) { if (!byVerse.has(v.osis)) byVerse.set(v.osis, []); byVerse.get(v.osis).push(p.id); }
    const links = linkTipnr(p, tix);
    const forms = placeForms(p, links, der.altEn);
    const km = koMap[p.id] || {};
    const st = {};
    for (const v of p.verses) { const s = sim.status.get(`${p.id}|${v.osis}`); st[s] = (st[s] || 0) + 1; }
    info.set(p.id, {
      id: p.id, en: p.en, place: p, links, forms, generics: expectedGenerics(forms),
      ko: km.ko ?? null, conf: km.confidence || 0, source: km.source || 'none',
      manual: !!der.overrides[p.id], override: der.overrides[p.id] || null, auto: der.auto[p.id] || null,
      displayed: !!web.places[p.id], n: web.places[p.id] ? web.places[p.id].n : 0,
      status: st, verseMap: new Map(p.verses.map(v => [v.osis, v])),
    });
  }
  const verseKey = osis => {
    const [b, c, v] = osis.split('.');
    return (web.bookOrder[b] ?? 99) * 1e6 + Number(c) * 1e3 + Number(v);
  };
  return { root, rawDir, web, der, ob, tipnr, tix, koMap, suppressed, oneSyl, sim, simPlaces, byVerse, info, verseKey,
    repro: { mentions: total, diffVerses }, MIN_CONF, VERSIONS };
}

/** 한글 절 표기: '창 14:3' */
export function koRefOf(ctx, osis) {
  const [b, c, v] = osis.split('.');
  return `${ctx.web.abbr[b] || b} ${c}:${v}`;
}
