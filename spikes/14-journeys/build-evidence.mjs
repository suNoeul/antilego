// 여정 장면에 쓰인 장소마다 "places.json 의 좌표가 얼마나 확실한가"를 OpenBible 원자료에서 뽑아
// spikes/14-journeys/place-evidence.json 에 남긴다. 좌표를 새로 만들거나 고치지 않는다.
//
//   node spikes/14-journeys/build-evidence.mjs            # 다시 만든다
//   node spikes/14-journeys/build-evidence.mjs --check    # 저장된 파일이 원자료와 같은지 본다
//
// 원자료: openbibleinfo/Bible-Geocoding-Data (CC BY 4.0) 의 ancient.jsonl.
// 저장소에는 넣지 않는다(data/raw 는 git 제외). 위치는 OPENBIBLE_ANCIENT 로 바꿀 수 있다.
// 원자료가 없으면 --check 는 건너뛰고, 검사(lab.unit.mjs)는 저장된 파일만으로 돈다.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const root = fileURLToPath(new URL('../../', import.meta.url));
export const EVIDENCE_PATH = 'spikes/14-journeys/place-evidence.json';
export const RAW_PATH = process.env.OPENBIBLE_ANCIENT || join(root, 'data/raw/openbible/ancient.jsonl');
// OpenBible 설명: time_total 은 1000 분율의 확신도이고 500 이상이면 높은 확신이다.
// 식별 점수 × (해결 점수 / 1000) 은 OpenBible 이 스스로 쓰는 좌표 확신도 계산과 같다(readme `score`).
export const THRESHOLD = 500;
export const SOURCE = {
  name: 'OpenBible.info Bible Geocoding Data',
  repo: 'openbibleinfo/Bible-Geocoding-Data',
  commit: '7eb18a5ee62f27b9b93bd6689ea272d76dd23b8f',
  date: '2021-11-01',
  license: 'CC BY 4.0',
  file: 'ancient.jsonl',
};

const json = path => JSON.parse(readFileSync(join(root, path), 'utf8'));
const strip = s => String(s || '').replace(/<[^>]+>/g, '');
const km = (a, b) => {
  const rad = d => d * Math.PI / 180, R = 6371;
  const h = Math.sin(rad(b[1] - a[1]) / 2) ** 2
    + Math.cos(rad(a[1])) * Math.cos(rad(b[1])) * Math.sin(rad(b[0] - a[0]) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
};

// 지도에 어떻게 올릴지: point(한 점) · area(넓은 곳의 대표점) · none(표시하지 않음).
export function classify(e) {
  if (!e || e.score == null) return { map: 'none', why: 'uncertain' };
  if ((e.types || []).includes('body of water')) return { map: 'none', why: 'water' };
  if (e.score < THRESHOLD) return { map: 'none', why: 'uncertain' };
  if (e.geometry !== 'point' || e.lonlat_type !== 'point') return { map: 'area' };
  return { map: 'point' };
}

export function journeyPlaceIds() {
  const ids = [];
  for (const j of json('web/data/lab/journey/index.json').journeys) {
    for (const s of json(`web/data/lab/journey/${j.id}.json`).scenes) if (!ids.includes(s.place)) ids.push(s.place);
  }
  return ids;
}

export function computeEvidence(rawPath = RAW_PATH) {
  const places = json('web/data/places.json');
  const want = new Set(journeyPlaceIds());
  const rows = new Map();
  for (const line of readFileSync(rawPath, 'utf8').split('\n')) {
    if (!line) continue;
    const id = /"id":\s*"(a[0-9a-f]+)"/.exec(line.slice(-400))?.[1] || JSON.parse(line).id;
    if (want.has(id)) rows.set(id, JSON.parse(line));
  }
  const out = {};
  for (const id of want) {
    const row = rows.get(id), p = places[id];
    if (!row || !p) { out[id] = null; continue; }
    const cands = [];
    for (const ident of row.identifications || []) {
      const total = ident.score?.time_total ?? 0;
      for (const res of ident.resolutions || []) {
        if (!res.lonlat) continue;
        const [lon, lat] = res.lonlat.split(',').map(Number);
        const best = res.best_time_score;
        cands.push({ lon, lat, time_total: total, best_time_score: best ?? null,
          score: Math.round(total * (best != null ? best / 1000 : 1)),
          geometry: res.ancient_geometry || null, lonlat_type: res.lonlat_type || null,
          site: strip(res.description) });
      }
    }
    const mine = cands.filter(c => Math.abs(c.lon - p.lon) < 2e-5 && Math.abs(c.lat - p.lat) < 2e-5)
      .sort((a, b) => b.score - a.score)[0];
    const e = { en: row.friendly_id, types: row.types || [], lonlat: [p.lon, p.lat], candidates: cands.length };
    if (mine) {
      Object.assign(e, { site: mine.site, score: mine.score, time_total: mine.time_total,
        ...(mine.best_time_score != null ? { best_time_score: mine.best_time_score } : {}),
        geometry: mine.geometry, lonlat_type: mine.lonlat_type });
      const alt = cands.filter(c => c !== mine && km([c.lon, c.lat], [mine.lon, mine.lat]) > 1)
        .sort((a, b) => b.score - a.score)[0];
      e.alt = alt ? { site: alt.site, score: alt.score, km: Math.round(km([alt.lon, alt.lat], [mine.lon, mine.lat])) } : null;
    } else {
      e.score = null;
    }
    Object.assign(e, classify(e));
    out[id] = e;
  }
  return { source: SOURCE, threshold: THRESHOLD,
    note: 'score = 식별 time_total × (해결 best_time_score / 1000, 있을 때). 1000 분율의 확신도. '
      + 'places.json 좌표와 일치하는 후보의 값이다. alt 는 1km 넘게 떨어진 다른 후보 중 가장 높은 것.',
    places: out };
}

// 한 곳을 한 줄에 적는다 — 장소가 바뀌면 그 줄만 달라진다.
export const serialize = data => `{\n "source": ${JSON.stringify(data.source)},\n "threshold": ${data.threshold},\n`
  + ` "note": ${JSON.stringify(data.note)},\n "places": {\n`
  + Object.entries(data.places).map(([id, e]) => `  ${JSON.stringify(id)}: ${JSON.stringify(e)}`).join(',\n')
  + '\n }\n}\n';

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const check = process.argv.includes('--check');
  if (!existsSync(RAW_PATH)) {
    console.log(`OpenBible 원자료가 없습니다: ${RAW_PATH}`);
    console.log(check ? '저장된 place-evidence.json 을 그대로 씁니다(건너뜀).' : 'OPENBIBLE_ANCIENT 로 ancient.jsonl 의 위치를 알려 주세요.');
    process.exit(check ? 0 : 1);
  }
  const next = serialize(computeEvidence());
  if (check) {
    const cur = existsSync(join(root, EVIDENCE_PATH)) ? readFileSync(join(root, EVIDENCE_PATH), 'utf8') : '';
    if (cur !== next) { console.error('place-evidence.json 이 원자료·여정 데이터와 다릅니다. 다시 만들어 주세요.'); process.exit(1); }
    console.log('place-evidence.json: 원자료와 일치');
  } else {
    writeFileSync(join(root, EVIDENCE_PATH), next);
    const d = JSON.parse(next).places, n = Object.keys(d).length;
    const by = k => Object.values(d).filter(e => e?.map === k).length;
    console.log(`place-evidence.json: ${n}곳 (점 ${by('point')} · 넓은 곳 ${by('area')} · 표시 안 함 ${by('none')})`);
  }
}
