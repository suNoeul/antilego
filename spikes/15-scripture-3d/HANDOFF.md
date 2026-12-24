# Spike 15 (트랙 B1) 인계

이어받는 Worker는 이 파일과 `RESULT.md`, 작업 폴더만 보고 이어서 일한다.
지시서: `/Users/snow/Workspace/_PERSONAL/Antilego-wt/_briefs/COMMON.md`, `B1.md`, `USAGE.md`.

## 지금까지 한 일

| 커밋 | 내용 |
|---|---|
| `[B1 구간 1]` | 성막 치수 데이터, 계산 모듈(`core.js`, `text.js`), 데이터 검사(`lab.unit.mjs`) |
| `[B1 구간 2]` | 본문 진입점과 치수 패널(`model3d.js`, `view.js`, `model3d.css`), 브라우저 검사(`lab.browser.mjs`), 아직 쓰이지 않는 `gl.js` |

main의 `d1f34b1`(공용 도우미 `annotate.js`)까지 한 번 병합했다(LEAD가 그때만 허락). 다시 `git merge` 하지 않는다.
공유 파일은 하나도 고치지 않았다. 판단과 이유는 `RESULT.md`의 "판단과 그 이유"에 있다.

## 남은 일(순서대로)

### 구간 3 — 패널 안의 3D 그리기

`view.js`의 `shell.append(head, live, card, …)`에서 `head` 바로 아래에 무대(`.m3d-stage`)와 규빗 전환 줄을 넣는다.
카드, 항목 목록, 치수 표, 가정은 그대로 둔다. 재료는 이미 있다.

- `web/lab/model3d/gl.js`: `createRenderer(canvas, { onLost, onRestored })` → `null`(WebGL 없음) 또는
  `{ lost, draw(clear, layers), read(), dispose() }`. 꼭짓점은 클립 공간의 실수 7개(x, y, z, r, g, b, a).
  `layers`는 `{ data, depthTest, depthWrite, blend, offset }`의 배열이고 순서대로 그린다.
- `web/lab/model3d/core.js`: `partsOf`, `leavesOf`, `allParts`, `boundsOf`, `dimBox`, `sceneItems`(따로 보는 항목 처리),
  `PERSON_SHAPE`, `basis`, `project`, `rayAt`, `fitCamera`, `pick`, `CUBIT_CM`, `PERSON_CM`. 검사가 붙어 있다.

정해 둔 설계(바꿔도 되지만 이유를 RESULT.md에 적는다):

1. **평행 투영**. 시점은 `{ target, az, el, span }`. 기본 각은 `model.camera`(도 단위, 성막은 az 28, el 30).
   드래그로 돌리고(az −= dx·0.008, el += dy·0.006, el은 6°–90°), 휠·핀치로 확대, 두 손가락·Shift+드래그로 이동.
   캔버스는 `tabindex=0`으로 두고 방향키로 돌리고 +/−로 확대한다. "위에서" 버튼은 az 0, el 90°(동쪽이 오른쪽, 북쪽이 위).
2. **투영은 JS에서** `project()`로 하고 NDC로 바꿔 넘긴다: x = sx/W·2−1, y = 1−sy/H·2, z = −depth/R(R은 장면의 지름+1).
   선은 화면 공간에서 두께를 준 사각형으로 만든다(WebGL의 선 굵기는 1px로 묶여 있다).
3. **겹 순서**: 바닥(깊이 쓰기 끔) → 상자의 면(`offset: true`)과 사람 → 상자의 모서리 → 두께 없는 면(반투명, 깊이 쓰기 끔)
   → 면의 테두리 → 치수선(깊이 검사 끔). 반투명 면은 모두 같은 먹색에 알파만 달라서 그리는 순서를 가릴 필요가 없다.
4. **무채색**: 패널의 `getComputedStyle`에서 배경색과 글자색을 읽어 그 둘을 섞은 값만 쓴다.
   밝은 테마는 윗면 0.12, 옆면 0.24·0.33, 고른 항목 0.46·0.60·0.70, 모서리 0.62. 다크 테마는 윗면이 가장 밝도록
   (0.40, 0.30, 0.22 / 고른 항목 0.86, 0.72, 0.60) 뒤집는다. 면은 먹색 알파 0.08(고르면 0.26). `data-theme`이 바뀌면 다시 읽는다.
5. **사람 실루엣**: `PERSON_SHAPE`(키 1)를 `PERSON_CM / 고른 환산(45 또는 52)` 규빗으로 키워, 카메라의 오른쪽 벡터를 따라
   세운다(늘 정면). 위에서 볼 때 사라지지 않게 발밑에 반지름 0.13×키의 원반을 그린다.
   자리는 고른 항목의 `personAt`, 없으면 `model.person.at`. 성막 안의 기물을 고르면 남쪽 벽 밖에 선다(데이터에 반영됨).
   규빗 전환(약 45cm / 약 52cm)은 사람의 크기만 바꾸고, 미터 표기는 늘 범위다.
6. **치수 없는 것**: `marker: "spot"`(등대, 물두멍)은 화면 크기가 변하지 않는 HTML 표지(점선 동그라미)로,
   `marker: "line"`(장, 문장)은 바닥의 점선으로 그린다. 크기를 암시하지 않기 위해서다.
7. **고른 항목**: 면을 진하게, 모서리를 굵게. `dimBox(model, item)`의 모서리에 치수선을 그리고
   HTML 라벨("장 2.5규빗" / "약 1.1–1.3m")을 붙인다. `derived`가 있으면 "(계산)"을 붙여 점선으로.
   라벨은 `.m3d-labels`(pointer-events: none) 안에 두고, 우선순위 순서로 놓되 겹치면 숨긴다. 방위(`model.compass`)와
   항목 이름, "사람 170cm"도 같은 방식이다.
8. **고르기**: 캔버스를 누르면 `rayAt` → `pick(sceneItems(...), ray)`. 작은 기물과 표지는 화면 거리 14px 안이면 고른다.
   빈 곳을 누르면 전체 보기. 고르면 `fitCamera(항목 ∪ 사람, margin 1.3, minSpan 7)`로 350ms 동안 옮긴다
   (`prefers-reduced-motion`이면 바로). `view: "alone"`(앙장)은 그 항목과 사람만 있는 장면으로 바꾼다.
9. 그릴 일이 있을 때만 `requestAnimationFrame`으로 그린다. DPR은 2까지. `ResizeObserver`로 크기를 따른다.
10. `createRenderer`가 `null`이면 무대 자리에 "이 기기에서는 3D를 그릴 수 없어 치수 표로 보여 드립니다"를 적고
    지금의 화면(카드와 치수 표)을 그대로 쓴다. 검사에서는 `HTMLCanvasElement.prototype.getContext`를 막아서 확인한다.

끝나면 진입 버튼 글(`index.json`의 `entry`)을 "성막 모형"으로, 패널의 작은 제목("본문 치수")을 맞게 고친다.
브라우저 검사에 더할 것: `renderer.read()`로 실제로 그려졌는지, 캔버스를 눌러 고르기(항목의 화면 좌표를 주는
검사용 손잡이를 `window.__m3d`에 더한다), WebGL 없는 길, 열기 전에는 `gl.js`를 받지 않는지, 모바일 폭에서 캔버스 조작.

### 구간 4 — 노아의 방주, 골리앗의 키

같은 형식으로 `ark.json`(창 6:15, 상자 하나. 삼층과 창과 문은 치수가 없거나 모호해 그리지 않는다),
`goliath.json`(삼상 17:4 "여섯 규빗 한 뼘" = 6.5규빗. `shape: "pole"`인 높이 막대 둘과 사람)을 더하고 `index.json`에 올린다.
골리앗은 형상을 지어내지 않고 높이만 보인다. 읽기가 갈린다는 것을 화면에 밝힌다:
개역한글·KJV·BSB(마소라 본문)는 여섯 규빗 한 뼘, 칠십인역의 주요 사본과 사해 사본 4QSam^a, 요세푸스는 네 규빗 한 뼘.
출처는 J. Daniel Hays, "Reconsidering the Height of Goliath," JETS 48/4 (2005) 701–14(읽고 확인함).
둘 중 하나를 고르지 않는다. 사본 쪽 수치는 `dims[].variant: true`와 `source`로 적는다(`lab.unit.mjs`는 `variant`를 형상 대조에서 건너뛴다.
근거 구절 대조도 건너뛰게 하고 `source`가 있는지 확인하는 검사를 더한다). 한 뼘은 반 규빗(`core.js`의 `SPANS_PER_CUBIT`).

### 구간 5 — 마무리

- 스크린샷: `M3D_SHOTS_DIR=spikes/15-scripture-3d/shots node spikes/11-reading-context/verify/run.mjs`
  (라이트, 다크, 모바일 390px). 지금 있는 세 장은 3D가 들어가기 전의 모습이다.
- RESULT.md에 적을 것: 처음 여는 데 걸린 시간, 내려받는 용량(파일 크기와 gzip), 모바일 폭에서의 조작감,
  질문에 대한 답, 순호 님께 요청할 판정, "노션 반영 필요".
- 메모만 남길 것: 솔로몬 성전(왕상 6–7)과 새 예루살렘(계 21:16)을 지금 형식이 감당하는지.
  WebXR·AR은 구현하지 않고 가능성만(직접 쓴 WebGL로는 어렵고, 필요해지면 Three.js를 들이는 것이 맞다).

## 주의할 점

- `model3d.js`의 `onChapter`는 이미 표시가 붙은 장에는 다시 붙이지 않는다. 두 번 붙이면 제 표시와 겹쳐
  절 끝 표지가 잘못 생긴다.
- 본문 표시는 반드시 `web/lab/annotate.js`로 한다. 단위 트랙(C2)이 "규빗"을 먼저 감싸면 이쪽 표현은 감싸지 못하고
  절 끝 표지로 바뀐다(검사 9번). 두 실험 기능을 함께 켰을 때의 모습은 LEAD가 정할 일이라 최종 보고에 적는다.
- 역본을 바꿨을 때(개역한글이 아니면 표시 없음)의 브라우저 검사는 아직 없다.
- 전체 검사는 `node spikes/11-reading-context/verify/run.mjs`. 8765 포트의 서버는 다른 프로젝트의 것이라 건드리지 않는다.
  미리보기는 8773. 푸시, main 병합, Notion 쓰기는 하지 않는다.
- 순호 님 판정이 필요한 것(최종 보고에 넣는다): 성막 안쪽 폭 10규빗 등 배치의 가정을 이대로 보여도 되는지,
  크기 비교용 사람을 성소 가까이(벽 밖)에 세워도 되는지, 지시·제작 근거를 함께 보이는 방식.
