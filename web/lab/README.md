# web/lab — 실험 기능

판정 전의 기능을 여기에 둔다. 주소에 `?lab=이름,이름`이 있을 때만 불러오며,
표시가 없으면 기존 화면의 요청과 동작이 달라지지 않는다. 채택되면 본 기능으로 옮긴다.

## 규약

- 파일: `web/lab/<이름>.js`. 이름은 소문자·숫자·하이픈(`/^[a-z][a-z0-9-]{0,31}$/`).
  딸린 파일은 `web/lab/<이름>.css`, `web/lab/<이름>/…`, 데이터는 `web/data/lab/<이름>/…`에 둔다.
- 모듈은 `export async function init(app, lab)`을 내보낸다.
  - `app`: `window.__antilego`와 같다. `state`, `go(book, ch, sel)`, `navVerse`, `setPanel`, `scene()`,
    `terrain`(지형 지도 객체, 없으면 null. MapLibre는 `app.terrain.map`), `terrainActive()`, `ensureTerrain()`,
    `getJSON(path)`, `DATA_BASE`, `bust(path)`, `ls`, `bookOf(id)`, `contextPanel`, `scrollToVerse(n)` 등.
  - `lab.on(type, fn)`: `chapter`(본문을 새로 그림, `{book, ch, ver}`), `apply`(장·지명 선택 반영, `{book, ch, sel}`),
    `terrain`(지형 지도가 준비됨). 해제 함수를 돌려준다.
  - `lab.css(path)`, `lab.url(path)`: `web/lab/` 아래 파일을 캐시 버전과 함께 불러온다.
  - `lab.has(name)`: 다른 실험 기능이 함께 켜졌는지 확인한다.
- 시작된 실험 기능은 `<html data-lab="이름 이름">`과 `window.__antilegoLabs`에 남는다.
- 본문은 `#verses` 안의 `p.verse[data-v]`다. 본문 글자를 바꾸지 않는다(개역한글 동일성유지).
  낱말에 표시를 붙일 때는 `chapter` 알림 뒤에 공용 도우미 `web/lab/annotate.js`를 쓴다
  (`verseText(p)`, `annotate(p, ranges, make, 이름)`, `unannotate(root, 이름)`, `findAll(text, word)`).
  이 도우미는 본문 글자를 그대로 두고, 기존 `button.place`와 먼저 붙은 표시(`.lab-mark`)를 건드리지 않으며, 겹치는 구간은 건너뛴다.
  여러 실험 기능을 함께 켰을 때 서로의 표시를 깨지 않게 하려는 것이므로, 텍스트 노드를 직접 감싸지 않는다.
- 실험 기능이 실패해도 읽기 화면은 그대로 동작해야 한다. `console.error`를 남기지 않는다.
- 무거운 라이브러리는 실제로 열 때만 `import()`한다. 버전을 고정해 `web/vendor/`에 두고 라이선스를 RESULT.md에 적는다.
- `app.js`, `index.html`, `styles.css`를 고쳐야 하면 가장 작게 고치고 RESULT.md에 이유를 적는다.
  표시가 없을 때의 동작과 기존 검사 결과가 달라지면 안 된다.

## 검사

`node spikes/11-reading-context/verify/run.mjs`가 아래 이름의 파일을 찾아서 함께 돌린다.

| 파일 | 실행 조건 | 내용 |
|---|---|---|
| `spikes/NN-이름/verify/lab.unit.mjs` | 항상 | 브라우저 없이 도는 검사 |
| `spikes/NN-이름/verify/lab.browser.mjs` | 기본 실행(CI 포함) | 전용 Chrome. 외부망 없이 통과해야 한다 |
| `spikes/NN-이름/verify/lab.terrain.mjs` | `--terrain`일 때만 | 실제 지형 타일이 필요한 검사 |

브라우저 검사는 `WEB_ORIGIN`(검사용 서버 주소)과 `CDP_PORT`를 환경 변수로 받는다.
외부 요청을 막는 드라이버는 `spikes/09-a11y-esv/verify/cdp.mjs`를 쓴다. 본보기는 `spikes/12-lab-host/verify/lab.browser.mjs`.
