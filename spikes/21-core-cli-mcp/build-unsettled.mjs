// unsettled.json 을 만든다 — 출처(OpenBible.info)의 가장 유력한 답이 '위치를 모름' 또는 '지명이 아님'인 장소.
//   node spikes/21-core-cli-mcp/build-unsettled.mjs [data/raw/openbible/ancient.jsonl]
// 원본은 git 에 없다(spikes/00-ko-place-mapping/fetch.sh 로 받는다). 결과만 커밋한다.
//
// 왜 필요한가: web/data/places.json 의 좌표는 '좌표가 있는 후보' 가운데서 고른 것이다(spikes/01-web-prototype/build.py).
// 가장 유력한 답이 '위치를 모름'이면 그 답에는 좌표가 없으므로, 덜 유력한 후보의 좌표가 대신 들어간다.
// 예) 에덴: 신뢰도(1000 만점)가 'unknown location' 447, 'in Babylonia' 131 인데 좌표는 바벨론의 것이다.
// places.json 만 보고는 이것을 구별할 수 없다.
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

export function findUnsettled(jsonl, used) {
  const out = {};
  for (const line of jsonl.split('\n')) {
    if (!line.trim()) continue;
    const place = JSON.parse(line);
    if (!(place.id in used)) continue;
    // 원본은 후보를 time_total(지금 학계의 신뢰도, 1000 이 만점) 순서로 싣는다. 순서를 믿지 않고 다시 고른다.
    const score = x => x.score?.time_total ?? 0;
    const best = (place.identifications || []).reduce((a, b) => (score(b) > score(a) ? b : a));
    if (best.class === 'special') out[place.id] = best.description.replace(/<[^>]+>/g, '');
  }
  return Object.fromEntries(Object.entries(out).sort(([a], [b]) => (a < b ? -1 : 1)));
}

if (import.meta.main) {
  const root = new URL('../../', import.meta.url);
  const raw = process.argv[2] ?? new URL('data/raw/openbible/ancient.jsonl', root);
  const used = JSON.parse(readFileSync(new URL('web/data/places.json', root), 'utf8'));
  const jsonl = readFileSync(raw, 'utf8'), places = findUnsettled(jsonl, used);
  const [, revision] = /OPENBIBLE_SHA="(\w+)"/.exec(readFileSync(new URL('spikes/00-ko-place-mapping/fetch.sh', root), 'utf8'));
  writeFileSync(new URL('unsettled.json', import.meta.url), JSON.stringify({
    source: 'OpenBible.info Bible Geocoding, data/ancient.jsonl (CC BY 4.0, https://www.openbible.info/geo/)',
    revision, sha256: createHash('sha256').update(jsonl).digest('hex'),
    rule: "identifications 가운데 score.time_total 이 가장 높은 것의 class 가 'special' 인 장소와 그 설명",
    places,
  }, null, 2) + '\n');
  console.log(`${Object.keys(places).length}곳`);
}
