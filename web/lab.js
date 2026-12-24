// 실험 기능 로더. 주소에 ?lab=이름,이름 이 있을 때만 app.js가 이 파일을 불러온다.
// 이름마다 web/lab/<이름>.js 를 불러 init(app, lab)을 부른다. 규약은 web/lab/README.md.
// 실험 기능 하나가 실패해도 다른 실험 기능과 읽기 화면은 그대로 동작해야 한다.
const V = '__V__';
const NAME = /^[a-z][a-z0-9-]{0,31}$/;

export async function startLabs(param, app) {
  const names = [...new Set(String(param).split(',').map(s => s.trim()).filter(s => NAME.test(s)))];
  const started = [];
  const lab = {
    names,
    has: name => names.includes(name),
    // web/lab/ 아래 파일의 주소(캐시 버전 포함). 예: lab.url('people.css')
    url: path => new URL(`./lab/${path}`, import.meta.url).href + `?v=${V}`,
    // 실험 기능의 CSS를 한 번만 붙인다.
    css(path) {
      const href = lab.url(path);
      if (document.querySelector(`link[data-lab-css="${path}"]`)) return;
      const link = document.createElement('link');
      link.rel = 'stylesheet'; link.href = href; link.dataset.labCss = path;
      document.head.append(link);
    },
    // app.js가 보내는 알림: 'chapter'(본문을 새로 그림), 'apply'(장·지명 선택 반영), 'terrain'(지형 지도 준비)
    on(type, fn) {
      const handler = e => { try { fn(e.detail || {}); } catch (err) { console.warn(`[lab] ${type} 처리 실패`, err); } };
      document.addEventListener(`antilego:${type}`, handler);
      return () => document.removeEventListener(`antilego:${type}`, handler);
    },
  };
  await Promise.all(names.map(async name => {
    try {
      const mod = await import(`./lab/${name}.js?v=${V}`);
      await mod.init?.(app, lab);
      started.push(name);
    } catch (err) {
      console.warn(`[lab] ${name} 실험 기능을 시작하지 못했습니다.`, err);
    }
  }));
  document.documentElement.dataset.lab = started.sort().join(' ');
  window.__antilegoLabs = { requested: names, started };
}
