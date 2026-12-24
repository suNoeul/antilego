// 점검에 쓰는 모든 것을 한 번에 읽어 묶는다. 읽기만 한다.
import { loadWeb, loadDerived, loadOpenBible, loadTipnr, VERSIONS } from './sources.mjs';
import { applyOverrides, simulate, MIN_CONF } from './rules.mjs';
import { indexTipnr, linkTipnr, placeForms, tipnrForms } from './names.mjs';
import { expectedGenerics } from './search.mjs';
import { commonWords, englishNames, simulateEn, prepareTipnrForEnglish } from './english.mjs';
import { buildSpanIndex } from './detect.mjs';

export function buildContext({ root, rawDir }) {
  const web = loadWeb(root);
  const der = loadDerived(root);
  const ob = loadOpenBible(rawDir);
  const tipnr = loadTipnr(rawDir);
  const tix = indexTipnr(tipnr);
  const { koMap, suppressed, oneSyl } = applyOverrides(der.auto, der.overrides);
  const simPlaces = [...ob.values()].map(p => ({ id: p.id, verses: p.verses.map(v => v.osis), hasCoord: !!p.chosen }));
  // 사전에 이형·제외·추가 절이 있으면 읽는다. 지금 사전에는 없으므로 결과가 같고, build-alt.patch 를 적용한 뒤에도 배포된 밑줄과 맞는다.
  const sim = simulate(web.text.krv, simPlaces, koMap, oneSyl, { useAlt: true });

  // 재현 확인: 옮겨 온 규칙이 배포된 mentions 와 한 절도 다르지 않아야 한다.
  // (Spike 11 build.mjs 가 삿 15·16장의 두 오버라이드를 장 파일에 따로 반영했으므로 그 뒤의 web/data 와 맞춘다.)
  const { mentions: total, diffVerses } = compareMentions(sim.mentions, web.mentions.krv);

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

  // 영문 역본도 같은 방식으로 재현한다. 이름 색인은 places.json 에 없는 장소까지 만들어 둔다(빠진 원인을 가르는 데 쓴다).
  prepareTipnrForEnglish(tipnr, tix);
  const common = commonWords([web.text.kjv, web.text.bsb]);
  const enNames = new Map([...ob.values()].map(p => [p.id, englishNames(p, tix, der.altEn, common)]));
  const simEn = {}, reproEn = {};
  for (const ver of ['kjv', 'bsb']) {
    simEn[ver] = simulateEn(web.text[ver], Object.keys(web.places), ob, enNames);
    reproEn[ver] = compareMentions(simEn[ver].mentions, web.mentions[ver]);
  }

  return { root, rawDir, web, der, ob, tipnr, tix, koMap, suppressed, oneSyl, sim, simPlaces, byVerse, info, verseKey,
    enNames, simEn, spanIndex: buildSpanIndex(web.text.krv), tipnrForms,
    repro: { krv: { mentions: total, diffVerses }, ...reproEn }, refs: compareRefs(web.placeRefs.versions, web.mentions), MIN_CONF, VERSIONS };
}

/** 다시 만든 밑줄과 배포된 밑줄의 차이. { mentions, diffVerses } */
export function compareMentions(simMentions, webMentions) {
  let mentions = 0, diffVerses = 0;
  for (const r of new Set([...simMentions.keys(), ...Object.keys(webMentions)])) {
    const mine = simMentions.get(r) || [];
    mentions += mine.length;
    if (mine.map(m => m.join(',')).join(';') !== (webMentions[r] || []).map(m => `${m.s},${m.e},${m.p}`).join(';')) diffVerses++;
  }
  return { mentions, diffVerses };
}

/** 지명 색인(place-refs.json)과 배포된 밑줄의 차이를 역본별로 센다. { krv: { pairs, missing, extra } } */
export function compareRefs(versions, mentions) {
  const out = {};
  for (const [ver, places] of Object.entries(versions)) {
    const index = new Set(Object.entries(places).flatMap(([pid, refs]) => refs.map(r => `${pid} ${r.join('.')}`)));
    const real = new Set(Object.entries(mentions[ver] || {}).flatMap(([osis, ms]) => ms.map(m => `${m.p} ${osis}`)));
    out[ver] = { pairs: real.size, missing: [...real].filter(k => !index.has(k)).length, extra: [...index].filter(k => !real.has(k)).length };
  }
  return out;
}

/** 한글 절 표기: '창 14:3' */
export function koRefOf(ctx, osis) {
  const [b, c, v] = osis.split('.');
  return `${ctx.web.abbr[b] || b} ${c}:${v}`;
}
