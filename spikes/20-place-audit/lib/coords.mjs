// 지금 지도에 찍는 좌표가 원자료의 견해와 맞는지 본다.
//
// build.py 는 여러 위치 후보 가운데 표결 평균(vote_average)이 가장 높은 것을 고른다.
// 평균은 한 표만 받은 후보도 높게 나오므로, 여러 문헌이 지지하는 후보를 한 문헌의 주장이 이기는 일이 생긴다.
// OpenBible 이 후보의 순서를 매길 때 쓰는 값은 time_total(1000 만점, 최근 문헌일수록 무겁게)이다.
export const LOW = 300;            // 고른 위치의 time_total 이 이보다 낮으면 "추정"으로 본다
export const GAP = 100;            // 1순위 후보가 이만큼 앞서야 "다른 후보가 앞섬"으로 본다
export const NEAR_KM = 5;          // 두 후보가 이보다 가까우면 지도에서 구별되지 않는다

export function km(a, b) {
  const r = Math.PI / 180, dLat = (b[1] - a[1]) * r, dLon = (b[0] - a[0]) * r;
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(a[1] * r) * Math.cos(b[1] * r) * Math.sin(dLon / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(x));
}

const label = i => i.special || i.desc || i.source || '';
const point = i => { const r = i.res.find(x => x.lonlat); return r ? r.lonlat : null; };

/**
 * 장소 하나의 좌표 판정.
 *   { grade, chosen, top, km }
 *   grade: 'ok' | 'other'(다른 후보가 앞섬) | 'unknown'(1순위가 "위치 모름·지명 아님") | 'low'(고른 후보가 1순위지만 신뢰가 낮음)
 */
export function judgeCoord(place) {
  if (!place.chosen) return { grade: 'none' };
  const c = place.idents.find(i => i.i === place.chosen.ident);
  const top = [...place.idents].sort((a, b) => b.timeTotal - a.timeTotal || b.voteTotal - a.voteTotal || a.i - b.i)[0];
  const at = [place.chosen.lon, place.chosen.lat], tp = point(top);
  const chosen = { label: label(c), time: c.timeTotal, votes: c.voteCount, total: c.voteTotal, lonlat: at };
  const best = { label: label(top), time: top.timeTotal, votes: top.voteCount, total: top.voteTotal, lonlat: tp, special: top.special || null };
  if (top.i === c.i) return { grade: c.timeTotal < LOW ? 'low' : 'ok', chosen, top: best, km: 0 };
  if (top.special && !tp) return { grade: 'unknown', chosen, top: best, km: null };
  const d = tp ? km(at, tp) : null;
  if (d !== null && d < NEAR_KM) return { grade: Math.max(c.timeTotal, top.timeTotal) < LOW ? 'low' : 'ok', chosen, top: best, km: d };
  if (top.timeTotal - c.timeTotal >= GAP) return { grade: 'other', chosen, top: best, km: d };
  return { grade: c.timeTotal < LOW ? 'low' : 'ok', chosen, top: best, km: d };
}
