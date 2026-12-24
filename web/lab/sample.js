// 실험 기능의 본보기이자 로더 검사용 모듈. ?lab=sample 로 켠다. 화면에는 아무것도 그리지 않는다.
export async function init(app, lab) {
  const seen = { chapter: 0, apply: 0, terrain: 0, last: null };
  lab.on('chapter', detail => { seen.chapter++; seen.last = `${detail.book}.${detail.ch}`; });
  lab.on('apply', () => { seen.apply++; });
  lab.on('terrain', () => { seen.terrain++; });
  window.__labSample = { seen, hasState: !!app.state, canGo: typeof app.go === 'function' };
}
