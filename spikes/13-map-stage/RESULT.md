# Spike 13 — 지도 무대 (Track A1)

- 실험 기능 이름: `stage` (`?lab=stage`) · 브랜치 `antilego/a1-map-stage`
- 검증할 질문: **기울인 화면에서 산과 골짜기가 한눈에 읽히는가.**
- 이 Spike의 코드는 순호 님의 2026-12-24 지시(Codex 한도 소진)에 따라 Claude가 작성했다.
- 상태: **진행 중.** 구간 1~5를 한 Worker가 사용량 기준에 닿아 멈췄고, 다른 Worker가 구간 6부터 이어받았다. 남은 일은 `HANDOFF.md`에 있다.

## 진행

| 구간 | 내용 | 상태 |
|---|---|---|
| 1 | 무대 보기를 여닫는 최소 시연과 검사 | 완료 |
| 2 | 높이 과장 1·2·3배와 화면 표기 | 완료 |
| 3 | 음영 다시 맞추기, 고도에 따른 옅은 색 | 완료 |
| 4 | 하늘과 지평선, 더 큰 기울기 | 완료 |
| 5 | 비교 스크린샷, 성능 기록, 중간 판정과 추천 기본값 | 완료 |
| 6 | 범위 밖 땅이 바다로 보이는 문제 처리, 카스피해, 느린 러너에서 실패하던 검사 | 완료 |
| 7 | 다른 실험 기능을 위한 진입점(시점 유지, 덧그리기) — 여정 트랙(A2)의 요청 | 완료 |
| 8 | 광역 장면의 구 표시 시험 | 완료 (채택하지 않음) |
| 9 | 기존 지형 검사의 실패 한 건 | 완료 (검사를 고침) |
| 10 | 무대의 출처 표기 보완 | 완료 |
| 11 | 최종 정리 | 남음 |

## 시연

미리보기 서버(예: `python3 -m http.server 8771 --directory web`)를 띄운 뒤 패널을 열고 지도 오른쪽 아래의 **크게 보기**를 누른다.

- 사사기 13장: `/?lab=stage#Judg.13`
- 여호수아 10장: `/?lab=stage#Josh.10`
- 사도행전 27장: `/?lab=stage#Acts.27`
- 누가복음 10장: `/?lab=stage#Luke.10`

## 만든 것

### 구간 1 — 무대 보기 (여닫기)

- `web/lab/stage.js`, `web/lab/stage.css`. 공용 파일(`app.js`, `index.html`, `styles.css`)과 `web/terrain.js`는 고치지 않았다.
- 패널 지도의 조작 줄 맨 앞에 **크게 보기** 버튼을 넣는다. 누르면 화면 대부분을 쓰는 무대(`<dialog>`)가 열린다.
  - 데스크톱: 화면 가장자리에서 16px 안쪽까지. 모바일 폭(900px 미만): 화면 전체.
  - 무대 위쪽에 "현대 지형 참고 · 고대 지형 복원 아님"이 항상 보인다. 아래쪽에 출처 한 줄과 조작 버튼(기울이기, 확대, 축소, 처음 구도)이 있다.
- 패널의 MapLibre 지도(`#terrain-map`)를 **그대로 무대로 옮겼다가 닫을 때 제자리로 되돌린다.** 지도를 새로 만들지 않으므로 GPU 컨텍스트와 타일 캐시가 하나로 유지되고, 다른 실험 기능이 `app.terrain.map`에 올린 레이어도 무대에서 그대로 보인다. `app.terrain`의 기존 속성과 메서드는 건드리지 않았다.
- 닫으면 읽던 자리로 돌아온다: 창 스크롤, 패널 스크롤, 선택한 지명, 지도 시점(중심·배율·기울기·방향), 포커스(연 버튼).
  - 무대 안에서 다른 지명을 골라 볼 수 있지만 방문 기록에 칸을 만들지 않고(`history.replaceState`), 닫을 때 원래 선택으로 되돌린다. 무대는 잠깐 들여다보는 각주이기 때문이다.
  - Esc, 닫기 버튼, 무대 바깥(어두운 배경) 누르기로 닫는다. Esc는 무대만 닫고 뒤의 패널은 그대로 둔다. 무대가 열린 동안 뒤쪽의 단축키(`/`, `g`)는 눌리지 않는다.
- 무대가 열린 동안 장이 바뀌면(뒤로 가기 등) 되돌리지 않고 닫는다. 읽던 자리가 이미 새 장이기 때문이다.
- 지형을 쓸 수 없을 때(`?map=simple`, 지형 실패, WebGL 없음)는 **크게 보기 버튼을 조용히 숨긴다.** 무대가 열린 동안 지형이 실패하면 무대를 닫고 간단 지도로 돌아간다.
  - 간단 지도(SVG)를 무대에 띄우는 쪽은 택하지 않았다. SVG 지도의 크기를 `app.js`의 `mapSize()`가 패널 폭에 묶어 정하므로 공용 파일을 고쳐야 하고, 이 Spike의 질문(기울인 화면의 지형)과도 무관하다.
- 움직임 줄이기(`prefers-reduced-motion`) 설정이면 구도 전환을 건너뛴다.

### 구간 2 — 높이 과장 1·2·3배

- 무대 아래쪽에 "높이 [1배][2배][3배]" 선택을 넣었다. 과장을 쓰면 위쪽 표기가 "현대 지형 참고 · 고대 지형 복원 아님 · **높이 2배 과장**"으로 바뀐다. 1배에서는 과장 표기가 없다.
- 무대는 **2배로 시작한다**(추천 기본값의 근거는 아래 "질문에 대한 답"). 고른 배율은 무대를 다시 열어도 유지되고, 새로 고치면 처음 값으로 돌아간다.
- **닫으면 패널 지도는 다시 1배다.** 패널의 "높이 배율 1배" 문구가 틀려지지 않는다.
- `web/terrain.js`에 선택 사항을 더했다(이 Track만 고치는 파일). 기본 동작은 그대로다.
  - `DEFAULT_LOOK = { exaggeration: 1 }`, `lookOf(look)`(1·2·3 밖의 값은 1배로), `terrainStyle(layers, colors, regions, look = DEFAULT_LOOK)`.
  - 지형 지도 객체에 `look` 속성과 `setLook(patch)` 메서드를 **추가**했다. 기존 속성과 메서드의 이름은 바꾸지 않았다.
  - `theme()`가 높이 1배를 박아 두던 것을 현재 보기의 배율을 쓰게 고쳤다(무대가 열린 채 테마를 바꿔도 배율이 유지된다).
  - 배율을 바꿀 때 `setTerrain`을 null을 거치지 않고 부른다. 받아 둔 지형 타일을 다시 요청하지 않는다(실제 타일 검사에서 요청 수가 그대로임을 확인).

### 구간 3 — 음영 다시 맞추기, 고도에 따른 옅은 색

- **짙은 음영**(`relief: 'bold'`): 음영 세기를 .4에서 .8로, 그림자 색을 라이트 `#4e5440`·다크 `#06090a`로 짙게 했다. 빛의 방향(315°)과 기준(`map`)은 그대로다.
  패널 값(.4, `#777c60`)으로는 기울여도 평면과 구분이 안 됐다. 짙은 음영은 무대에서만 쓰고, 닫으면 패널은 예전 값이다.
- **고도 색**(`tint: true`): MapLibre GL 5.20의 `color-relief` 레이어를 확인해 그대로 썼다. 땅 위, 음영 아래에 놓는다. 무대에 "고도 색" 버튼(켬·끔)과 범례가 있다.
  - 해수면(0m)에서 투명하다. 지중해는 DEM 값이 정확히 0이라 바다색이 그대로 비친다. 0~40m는 서서히 진해져서 해안 평야에 얼룩이 생기지 않는다.
  - **해수면보다 낮은 땅은 회녹색**이다. 요단 골짜기가 갈릴리 호수부터 사해까지 띠로 드러난다. 범례에 "회녹색은 해수면보다 낮은 땅"이라고 적었다.
  - 0~1,000m를 200m 간격으로 나눠 낮은 구릉(사사기 13장의 200~400m)에서도 색이 달라진다. 높은 산은 옅은 회갈색으로 밝아진다.
  - 라이트·다크 테마에 따로 눈금을 뒀다(`TINT_STOPS`). 불투명도 .75.
- 색 레이어는 **전용 DEM 소스(`tint`)**를 쓴다. 이미 타일을 받은 `relief` 소스에 레이어를 더하면 MapLibre가 그 소스를 다시 읽는데, raster-dem 타일이 `reloading` 상태에 머물러 지도가 끝내 "다 그림(idle)"이 되지 않았다(실제 타일로 확인). 전용 소스를 켤 때 만들고 끌 때 지운다.
  - 대가: 고도 색을 켜면 같은 주소의 타일을 한 번 더 요청한다(브라우저 캐시에 있으면 캐시에서 온다). 실제 타일 검사에서 누가복음 10장 기준 50건 → 64건.
- 눈으로 본 결과(1280×720, 높이 2배 + 짙은 음영 + 고도 색): 누가복음 10장에서 요단 골짜기·산지·해안 평야가 한눈에 갈리고, 사사기 13장처럼 좁은 장면에서도 능선과 골짜기가 읽힌다. 비교 스크린샷은 아래 "스크린샷" 절에 있다.

### 구간 4 — 하늘과 지평선, 더 큰 기울기

- 무대에서만 **최대 기울기를 78°**로 올린다(패널은 55° 그대로). 닫을 때 시점을 되돌린 뒤 55°로 낮춘다. 85°까지 눕혀 보면 땅보다 하늘이 많아져서 78°에서 막았다.
- 무대는 **60° 기울인 구도**로 시작한다(구간 1~3에서는 50°). "기울이기" 버튼은 위에서 보기(0°)와 60°를 오간다. 더 눕히려면 Ctrl+드래그, 두 손가락 끌기, Shift+↑를 쓴다.
- **하늘과 안개**(`sky: true`): MapLibre의 `sky`로 하늘색·지평선색·안개색을 정했다. 60° 이상 기울이면 먼 땅이 안개로 옅어지며 지평선이 생긴다. 라이트·다크에 따로 값을 뒀고 대기 효과(`atmosphere-blend`)는 껐다. 닫으면 하늘을 지운다.
- **방향 돌리기** 버튼(↺ ↻, 30°씩)을 넣었다. 골짜기를 다른 쪽에서 볼 수 있다. "처음 구도"는 장면 범위에 다시 맞추고 북쪽을 위로, 60°로 돌린다.

### 구간 6 — 자료 범위 밖 가리기, 카스피해

- **범위 밖 가리기**(`mask: true`, 무대에서만): 육지·강·호수 자료는 `[8, 24, 50, 43]`으로 잘려 있다. 그 밖은 땅인지 바다인지 그릴 수 없으므로 중립색(라이트 `#e4e0d7`, 다크 `#151311`)으로 가리고 경계선을 긋는다.
  세계 전체에서 범위 상자를 뺀 다각형 하나라서 새 자료가 필요 없다. 고치기 전은 `shots/before-acts27-no-mask.jpg`, 고친 뒤는 `shots/stage-acts27-light.jpg`다.
  - 범위 밖이 화면에 들어왔을 때만 범례에 "자료 범위 밖 · 땅과 바다를 그리지 않음"이 뜬다. 고도 색을 꺼도 남는다.
  - 빗금 무늬는 써 보고 버렸다. 기울이면 먼 쪽에서 무늬가 겹쳐 물결처럼 보인다. 지도 위에 글자를 눕혀 쓰는 방식도 45°부터 읽히지 않아서 범례로 옮겼다.
- **카스피해**: 수면이 해수면보다 28m 낮아서 고도 색이 "해수면보다 낮은 땅"(회녹색)으로 칠하고 있었다. 범례와 맞지 않는 잘못된 표시라서 같은 구간에서 고쳤다. 육지 자료에서 북동쪽 모서리의 물가를 떼어 바다색으로 덮는다(`caspianSea()`, 새 자료 없음).
- **광역 장면은 45°로 시작한다**(배율 5.5 미만). 60°로 눕히면 화면 위쪽 3분의 1이 범위 밖이 된다. 45°에서는 5분의 1로 줄고 지역 이름도 더 많이 보인다. 좁은 장면은 60° 그대로다.
- 78°로 눕혔을 때 지평선에 남던 바다색 띠를 없앴다(캔버스가 비는 곳의 배경을 지평선 색으로, `shots/stage-acts27-78.jpg`).
- 패널 지도는 그대로다. 검사가 닫은 뒤의 레이어 순서와 소스를 열기 전과 비교한다.

**세계 육지 자료를 들이는 안(하지 않음, 선택지)**

| | 중립색으로 가리기 (채택) | 세계 육지 자료 추가 |
|---|---|---|
| 자료 | 없음 | Natural Earth 1:110m land (127개 도형, 5.x판) |
| 용량 | 0 | 원본 138KB, 좌표를 소수 둘째 자리로 줄이면 87KB(gzip 28KB). 무대를 열 때만 받게 할 수 있다 |
| 라이선스와 표기 | — | 퍼블릭 도메인. 허락도 표기도 필요 없다("No permission is needed", "Crediting the authors is unnecessary"). 지금 표기의 "Natural Earth"로 충분하다 |
| 보이는 것 | 범위 밖은 빈 종이 | 범위 밖에도 대륙의 윤곽이 거칠게 보인다 |
| 약점 | 광역에서 위쪽 5분의 1이 빈다 | 경계에서 해상도가 1:10m에서 1:110m로 바뀌어 해안선이 어긋나고, 범위 밖에는 음영과 고도 색이 없어 평평한 땅으로 보인다 |

가리기를 고른 이유: 자료 추가가 없고, "모호하면 보여주지 않는다"는 원칙에 맞으며, 고대 지리와 무관한 북유럽 등을 그릴 까닭이 없다.

**느린 러너에서 실패하던 검사.** `lab.browser.mjs`의 "고도 색을 다시 켬"이 GitHub Actions에서 두 번 실패해 배포를 막았다. 지도가 다 그려지기를 4초만 기다렸는데 러너는 한 번 그리는 데 2~8초가 걸렸다.

- 재현: Chrome을 소프트웨어 렌더링(SwiftShader)으로 띄우고 저전력 코어에 묶으면(`taskpolicy -b`) 로컬에서도 같은 한 건만 실패한다(48/49). CDP의 `setCPUThrottlingRate`(rate 6)는 페이지 스레드만 늦추고 그리는 쪽은 늦추지 않아서 재현되지 않았다.
- 고침: 정해진 시간 대신 "움직임이 끝나고 타일이 다 그려졌다"가 참이 될 때까지 되풀이해서 본다(최대 30초, 실제 타일 검사는 60초). 같은 느린 조건에서 30초 한도에 닿지 않고 통과했다. 레이어를 껐다 켤 때 지도가 멈추는 결함은 아니었다.
- 멈춘 타일이 있으면 여전히 실패한다. 한도까지 `loaded()`가 참이 되지 않으면 `WARN` 줄이 찍히고 검사가 떨어진다.

### 구간 7 — 다른 실험 기능을 위한 진입점

여정 트랙(A2)의 요청을 LEAD가 전했다. `web/terrain.js`의 지형 지도 객체에 메서드를 더했다. 아무도 부르지 않으면 동작은 예전과 같다. 쓰는 법은 바로 아래 절에 있다.

### 구간 8 — 광역 장면의 구 표시 (시험하고 채택하지 않음)

사도행전 27장의 무대를 MapLibre의 `globe` 투영으로 바꿔 보았다. **무대에 넣지 않기로 했다.** 다시 만드는 스크립트는 `verify/globe.mjs`다(자동 검사에는 들어가지 않는다).

| 사진 | 무엇 | 본 것 |
|---|---|---|
| `shots/globe-mask-far.jpg` | 공 전체, 범위 밖은 중립색 | 공의 대부분이 비어 있고 지도는 가운데의 작은 조각이다. 지명도 겹친다 |
| `shots/globe-mask-near.jpg` | 지중해를 채우고 50° 기울임 | 지평선이 둥글어 보기에는 좋다. 읽을 수 있는 내용은 평면 45°(`stage-acts27-light.jpg`)와 같다 |
| `shots/globe-world-far.jpg` | 세계 육지(1:110m)를 깔고 공 전체 | 대륙이 보이지만 높이 자료의 타일 경계에서 땅 색이 끊긴다(경도 0° 부근). 카스피해 북쪽이 다시 땅 색으로 칠해지고, 잘린 해안선이 아프리카를 직선으로 가로지른다 |
| `shots/globe-world-near.jpg` | 세계 육지를 깔고 50° 기울임 | 가장 보기 좋다. 다만 같은 흠이 왼쪽 가장자리와 카스피해에 남는다 |

채택하지 않은 이유:

1. **읽는 데 보태는 것이 없다.** 이 Spike의 질문은 산과 골짜기가 읽히는가인데, 구에서는 땅의 높낮이가 보이지 않는다. 3D 높이를 켜도 눈에 띄는 차이가 없었다. "어디에서 어디로 갔나"는 평면 45°에서도 똑같이 읽힌다.
2. **자료가 더 필요하다.** 가리기만으로는 빈 공이 된다. 쓸 만하게 하려면 세계 육지 자료, 범위를 푼 높이 타일, 세계용 카스피해 처리, 잘린 해안선 지우기가 모두 있어야 한다. 성경 본문과 무관한 땅을 그리려고 늘리기에는 크다.
3. **MapLibre 5.20의 지원이 덜 되었다.** 구에서는 안개가 지원되지 않아 지평선이 딱 잘리고 콘솔 경고가 남는다. 3D 지형도 완전히 지원되지 않는다고 라이브러리가 스스로 경고한다.
4. **다른 트랙과 부딪친다.** 여정 트랙(A2)은 평면 투영을 전제로 카메라와 선의 자리를 계산한다. 무대에서 투영이 바뀌면 어긋난다.

나중에 다시 볼 조건: 바울의 여정 전체처럼 거리감이 중요한 장면을 따로 만들 때, 그리고 세계 육지 자료를 들이기로 했을 때.

### 구간 9 — 기존 지형 검사의 실패 한 건

`spikes/10-terrain/verify/context-browser.mjs`의 "mobile: Ps.23 시대 불특정이면 생략"이 이 트랙을 시작하기 전부터 떨어졌고, 그 때문에 `--terrain` 실행이 중간에 끝났다. **앱의 결함이 아니라 검사가 너무 일찍 확인한 것이어서 검사를 고쳤다.**

- 원인: 장을 옮기면 `app.js`가 본문을 먼저 비운다. 그 순간 화면 크기 감지(`relayout`)가 지도를 새 장으로 다시 그려서 지역 이름이 바로 사라진다. "대략적 위치" 안내문은 본문을 다 받은 뒤 `renderEra()`에서 숨는다.
  검사는 지도의 장 이름만 기다렸다가 둘 다 확인해서, 본문이 늦게 오면 떨어졌다. 두 변화 사이는 본문을 받는 동안뿐이고, 받고 나면 언제나 맞는다. 안내문은 접힌 "지도 안내와 출처" 안에 있어서 화면에서도 보이지 않는다.
- 확인: 본문 요청만 150ms 늦추면 고치기 전 검사는 4건이 떨어지고(50/54, 데스크톱과 모바일의 Ps.23·Gen.1), 고친 검사는 54/54로 통과한다.
- 고침: 지도의 장 이름과 함께 본문이 도착했는지도 기다린다(`arrive()`). 확인하는 내용은 그대로다. 남의 담당 파일이라 여기와 커밋 메시지에 이유를 남긴다.
- 고친 뒤 `node spikes/11-reading-context/verify/run.mjs --terrain`이 끝까지 통과했다: comparison 44/44, browser 33/33, context-browser 54/54, 무대(`lab.terrain.mjs`) 25/25.

### 구간 10 — 무대 안의 출처 표기

무대 왼쪽 아래의 "지형 © Mapterhorn · 해안선·강·호수 Natural Earth" 옆에 **"원천별 출처"**를 접어 두었다(`stage-sources.jpg`, `stage-sources-mobile.jpg`).

- 펴면 지도 위에 뜬다. 조작부의 높이는 바뀌지 않고, 지도를 가리는 동안에도 "닫기"와 조작 버튼을 누를 수 있다. Esc는 출처 창부터 닫고, 한 번 더 누르면 무대를 닫는다.
- 내용은 아래 조사에서 빠져 있다고 본 것을 모두 채웠다: Copernicus의 가공 고지("Produced using …")와 면책 문장(번역), 키프로스 토지측량국, Regione Siciliana, Regione Autonoma della Sardegna, IGN(코르시카), CC BY 4.0 링크, 가공했다는 사실.
- 원천의 이름과 라이선스는 Mapterhorn의 공개 목록(`attribution.json`, 2026-12-24)과 맞춰 보았다.

## 다른 실험 기능을 위한 진입점

`app.terrain`(지형 지도 객체)에 있다. 지형이 준비된 뒤에 쓴다(`app.terrainActive()`가 참일 때, 또는 `lab.on('terrain', …)` 알림을 받은 뒤).
지형 지도가 새로 만들어지면(간단 지도에 다녀오기, 실패 뒤 다시 시도) 시점 유지와 덧그림이 모두 사라지고 `terrain` 알림이 다시 온다. 그때 다시 건다.

### 시점 유지: `holdView(on, owner)`

```js
app.terrain.holdView(true, 'journey');    // 자동 맞춤을 끈다
app.terrain.map.flyTo({ … });             // 카메라는 직접 움직인다
app.terrain.holdView(false, 'journey');   // 다시 켠다
```

- 켜 두면 장이 바뀔 때 그 장의 범위로 되돌리지 않고, 화면 밖 지명을 골랐을 때 그쪽으로 옮기지도 않는다.
- 이름(`owner`)마다 따로 센다. 여러 기능이 함께 켤 수 있고, 모두 놓아야 풀린다. 지금 상태는 `app.terrain.viewHeld`다.
- 놓는다고 카메라가 움직이지는 않는다. 다음에 장이 바뀔 때부터 다시 자동으로 맞춘다.
- 사람이 누르는 "원래대로"와 "처음 구도" 버튼은 켜 둔 동안에도 동작한다.
- 켜 둔 채 무대를 열면 보던 중심·배율·방향을 두고 기울이기만 한다. 무대가 열린 동안 장이 바뀌면 무대는 예전처럼 닫히지만 카메라는 그대로 둔다.

### 덧그림: `addOverlay` · `updateOverlay` · `removeOverlay`

```js
const ok = app.terrain.addOverlay('journey', {
  sources: { 'journey-route': { type: 'geojson', data } },
  layers: [{ id: 'journey-line', type: 'line', source: 'journey-route', paint: { 'line-color': '#8a5a2b', 'line-width': 2 } }],
  onError: error => { /* 버려졌을 때. 지형은 그대로다 */ },
});
app.terrain.updateOverlay('journey', map => map.getSource('journey-route').setData(next));
app.terrain.removeOverlay('journey');
```

- `sources`와 `layers`는 MapLibre 스타일 그대로다. 레이어는 배열 순서대로 기본 지도의 맨 위에 쌓인다(지명 표지보다는 아래). 선과 면은 지형 표면에 입혀진다.
- 성공하면 `true`. 스타일이 틀렸거나 소스가 없으면 더하던 것을 모두 되돌리고 `false`를 준다.
- 나중에 자료나 타일을 하나라도 못 받으면 **그 덧그림만 버리고** `onError`를 부른다. 지형과 다른 덧그림은 그대로다. `console.warn` 한 줄이 남는다.
- 데이터나 색을 고칠 때도 `updateOverlay` 안에서 한다. `map.setPaintProperty`를 직접 부르다가 없는 레이어를 건드리면, 어느 덧그림의 오류인지 알 수 없어서 예전처럼 지형 전체가 내려간다.
- 같은 이름으로 다시 부르면 앞의 것을 갈아 끼운다. id는 다른 것과 겹치지 않게 `<기능 이름>-`으로 시작하기를 권한다. 기본 지도의 id(`land`, `rivers` 등)는 거절한다.
- 무대를 열고 닫아도 남는다. 무대의 "자료 범위 밖" 가리기보다 위에 그려진다.
- 테마에 따라 색을 바꾸려면 `<html data-theme>`의 변화를 보고 `updateOverlay`나 `addOverlay`를 다시 부른다. 자동으로 바뀌지는 않는다.
- **높이 자료(`elevation`, `relief`, `tint`)를 쓰는 레이어를 더하지 않는다.** 이미 타일을 받은 높이 자료에 레이어를 더하면 지도가 끝내 "다 그림" 상태가 되지 않는다(구간 3에서 확인). 필요하면 자기 `raster-dem` 소스를 함께 넣는다.

### 바뀌지 않는 이름

- 기본 지명 표지의 클래스는 `.terrain-label`(시대 이름은 `.is-region`이 더 붙는다)이다. `.terrain-label:not(.is-region)`로 숨기는 방식이 계속 통한다. 검사가 이 이름을 확인한다.
- `app.terrain`의 기존 속성과 메서드 이름도 그대로다.

## 질문에 대한 답 (중간 판정)

**기울인 화면에서 산과 골짜기가 한눈에 읽히는가 → 고도 색과 짙은 음영을 켠 무대에서는 읽힌다. 패널의 지금 값(높이 1배, 옅은 음영, 색 없음)으로는 기울여도 읽히지 않는다.**

스크린샷을 나란히 보고 내린 판단이다.

- **결정적인 것은 고도 색과 짙은 음영이고, 높이 과장이 아니다.**
  - 패널 값 그대로 60° 기울이면(`compare-luke10-x1-plain-calm-shade.jpg`) 요단 골짜기가 어디인지 알 수 없다.
  - 고도 색만 켜도 1배에서(`compare-luke10-x1-tint.jpg`) 요단 골짜기(회녹색 띠), 산지(황갈색), 해안 평야(옅은 녹색)가 바로 갈린다.
  - 좁은 장면(사사기 13장)은 색 차이가 작아서 짙은 음영이 일을 한다. 1배에 짙은 음영만으로도(`compare-judg13-x1-plain.jpg`) 능선과 골짜기가 보인다.
- **높이 과장은 좁은 장면에서 도움이 되고 광역에서는 거의 차이가 없다.**
  - 누가복음 10장(광역)의 1배와 3배(`compare-luke10-x1-tint.jpg`, `…-x3-tint.jpg`)는 레바논 산맥이 조금 도드라지는 정도다.
  - 사사기 13장(좁은 장면)의 3배(`compare-judg13-x3-tint.jpg`)는 동쪽 산지가 실제보다 훨씬 험해 보인다. 2배가 굴곡을 분명하게 하면서 덜 과장된다.
- **추천 기본값: 고도 색 켬 + 짙은 음영 + 높이 2배(화면에 표기) + 60° + 하늘 켬.** 지금 무대의 시작값이 이것이다.
  - 광역 장면(사도행전 27장처럼 배율 5.5 미만)만 45°로 시작한다(구간 6).
  - 과장을 기본으로 두는 것이 마음에 걸리면 **1배 + 고도 색 + 짙은 음영**으로 바꿔도 광역 장면의 읽힘은 거의 같다. 좁은 장면만 조금 밋밋해진다.
- 모바일 폭(390px)에서도 같은 설정이 읽힌다(`stage-luke10-mobile.jpg`). 조작 버튼은 두 줄로 접힌다.

## 스크린샷

`spikes/13-map-stage/shots/`(JPEG, 21장, 1.6MB). 만드는 스크립트는 `verify/shots.mjs`다(실제 타일).

- 네 장의 무대(라이트, 1280×720, 무대 시작값): `stage-judg13-light.jpg`, `stage-josh10-light.jpg`, `stage-acts27-light.jpg`, `stage-luke10-light.jpg`. 패널 지도와의 비교용 `panel-josh10-light.jpg`.
- 높이 1·2·3배 × 고도 색 켬·끔(누가복음 10장, 960×600): `compare-luke10-x{1,2,3}-{plain,tint}.jpg`. 음영 비교: `compare-luke10-x1-plain-calm-shade.jpg`(패널의 옅은 음영)과 `compare-luke10-x1-plain.jpg`(짙은 음영).
- 좁은 장면(사사기 13장): `compare-judg13-x1-plain.jpg`, `compare-judg13-x2-tint.jpg`, `compare-judg13-x3-tint.jpg`.
- 다크 테마: `stage-luke10-dark.jpg`, `stage-judg13-dark.jpg`. 모바일 폭(390×844): `stage-luke10-mobile.jpg`, `stage-judg13-mobile.jpg`, `stage-acts27-mobile.jpg`.

## 성능

`verify/shots.mjs`가 잰 값이다(`shots/perf.json`). 브라우저 캐시를 끈 첫 열기이고, M4 Pro의 헤드리스 Chrome(GPU 사용)이다.

| 장면 | 화면 폭 | 무대를 열고 다 그려질 때까지 | 여는 동안의 지형 타일 요청 | 그 전 패널 지도의 요청 |
|---|---|---|---|---|
| 사사기 13장 | 1280 | 2.4초 | 42건 | 7건 |
| 여호수아 10장 | 1280 | 2.6초 | 43건 | 14건 |
| 사도행전 27장 | 1280 | 2.3초 | 32건 | 4건 |
| 누가복음 10장 | 1280 | 3.0초 | 47건 | 6건 |
| 누가복음 10장 | 390 | 2.6초 | 27건 | 6건 |
| 사사기 13장 | 390 | 2.0초 | 18건 | 7건 |
| 사도행전 27장 | 390 | 0.7초 | 19건 | 4건 |

- 시간에는 0.5초의 구도 전환이 들어 있다. 무대는 화면이 크고 기울어 있어 더 많은 타일이 필요하고, DEM 소스가 셋(3D 지형, 음영, 고도 색)이라 같은 주소를 소스마다 요청한다. 브라우저 캐시가 켜진 평소에는 둘째·셋째 소스와 다시 열기가 캐시에서 온다(따로 재지는 않았다).
- 78°까지 눕히면 먼 땅까지 보여서 요청이 더 는다(누가복음 10장 실제 타일 검사에서 누계 80건 → 101건).
- 모바일 폭의 부하: 30° 돌리는 동안의 프레임 간격이 16.3ms(초당 60장)였다. **다만 데스크톱 GPU에서 폭만 줄여 잰 값이라 실제 휴대전화의 부하는 아니다.** 실제 기기 확인이 필요하다.

## 검사

- `spikes/13-map-stage/verify/lab.unit.mjs` (항상): 64건(하늘, 범위 밖 가리기, 카스피해, 진입점의 규칙 포함). 기본 보기의 스타일(레이어 순서, 소스, 음영 값)이 예전과 같은지, 배율이 지형 배율만 바꾸는지, 고도 색 레이어의 자리와 눈금(0m 투명, 오름차순), 잘못된 값이 기본으로 돌아가는지.
- `spikes/13-map-stage/verify/lab.terrain.mjs` (`--terrain`, 실제 타일): 25건(78°까지 기울고 그 이상은 막는지, 범위 밖·카스피해·지중해의 색, 덧그림과 시점 유지 포함). 무대가 2배로 시작하고 밝히는지, 지형 높이가 배율만큼 커지는지(예루살렘 692 / 1,385 / 2,077m), 배율을 바꿔도 타일을 다시 받지 않는지, 고도 색을 켜고 꺼도 지형이 유지되고 다 그려지는지, 닫으면 시점·1배·예전 음영으로 돌아오는지.
- `spikes/13-map-stage/verify/lab.browser.mjs` (기본 실행, 외부망 없음): 66건(최대 기울기·하늘·방향 돌리기와 닫은 뒤 복구, 광역 장면의 색, 덧그림의 오류 처리, 시점 유지 포함). 열기와 닫기, 읽던 자리 복귀, 키보드, 움직임 줄이기, 지형 실패, 장 이동, 모바일 폭(390px), 간단 지도에서 숨김.
  - 지형 타일은 `stage-driver.mjs`가 Node에서 만든 가짜 Terrarium PNG로 대신한다. 그래서 외부망 없이도 지형 지도를 실제로 띄워 검사한다.
  - WebGL이 없는 환경에서는 "버튼이 조용히 숨는다"만 확인하고 나머지를 건너뛴다(`SKIP` 줄이 찍힌다).

## 조사: Mapterhorn 사용 조건과 출처 표기 (Spike 10의 숙제)

2026-12-24에 공개 문서만 읽었다. 문의나 가입은 하지 않았다.

읽은 문서: <https://mapterhorn.com/faq/>, <https://mapterhorn.com/attribution/>, <https://download.mapterhorn.com/attribution.json>(원천 151건), <https://mapterhorn.com/data-access/>, <https://tiles.mapterhorn.com/tilejson.json>, <https://mapterhorn.com/privacy-policy/>(2026-07-07 갱신), 공식 예제 <https://mapterhorn.com/examples/attribute-visible-sources/>, 원천별 라이선스 PDF(`github.com/mapterhorn/mapterhorn/blob/main/source-catalog/<원천>/LICENSE.pdf`).

### `tiles.mapterhorn.com`의 허용 범위

- 상업·비상업 모두 쓸 수 있다. FAQ: "you can use the tiles endpoint for commercial and non-commercial purposes in accordance with the original source data licenses."
- 요청 수 제한: "Currently it does not have rate-limiting." 대량으로 받을 때는 PMTiles 묶음을 쓰라고 권한다. 우리처럼 화면에 보이는 타일만 받는 쓰임은 이 엔드포인트의 본래 용도다.
- 캐시와 오프라인 저장: 허용("in accordance with the source data licenses to the best of our knowledge"). 타일 응답은 `cache-control: public, max-age=604800`이다.
- Mapterhorn 자체의 라이선스는 없다("does not add its own license"). Mapterhorn 표기는 의무가 아니라 부탁이다.
- 직접 호스팅도 된다(PMTiles를 받아서). 가용성 보장(SLA) 문구는 없다. 후원으로 운영되는 공개 프로젝트이므로, 지금처럼 실패하면 간단 지도로 돌아가는 구조를 유지해야 한다.
- 개인정보: 요청의 IP, referrer, 브라우저 정보 등을 최대 30일 보관한다고 밝힌다. 독자의 브라우저가 타일을 직접 요청하므로 독자의 IP와 우리 사이트 주소가 Mapterhorn(Cloudflare)에 전달된다. 기존 패널 지도와 같은 조건이다.

### 원천별 출처 표기 의무

FAQ: "Many sources require attribution. You can link to https://mapterhorn.com/attribution for a full list of used sources." 즉 **전체 목록 페이지로의 링크가 Mapterhorn이 안내하는 최소 표기**다. TileJSON의 표기 문구도 `© Mapterhorn`(위 페이지 링크)이다.

우리 지도 범위 `[8, 24, 50, 43]`에 실제로 들어 있는 원천을 Mapterhorn의 공개 색인(`coverage-index.pmtiles`, 공식 예제와 같은 방법)으로 z9 타일 2,013개에 대해 확인했다(바다뿐인 157개에는 원천이 없다).

| 원천 | 타일 수 | 제공자 | 라이선스 | 표기 의무 |
|---|---|---|---|---|
| `glo30` | 1,856 | Copernicus GLO-30 (DLR, Airbus) | Copernicus WorldDEM-30 라이선스 | 정해진 고지문, 면책 문장 |
| `tinitaly` | 94 | INGV (TINITALY 1.1) | CC BY 4.0 | 출처 표시, 라이선스 링크 |
| `isr10` | 31 | ASTER GDEM 기반 이스라엘 10m (METI·NASA, 4cast 가공) | 퍼블릭 도메인 | 없음("courtesy of METI and NASA" 표시를 부탁) |
| `itsicily` | 21 | Regione Siciliana | CC BY 4.0 | 출처 표시 |
| `itsardegnacostiera`, `itsardegnaurban` | 25 | Regione Autonoma della Sardegna | CC BY 4.0 | 출처 표시 |
| `cy` | 7 | 키프로스 토지측량국 (Cyprus DTM 2019) | CC BY 4.0 | 출처 표시 |
| `frrgealti1corse` 등 3건 | 각 8 | IGN (코르시카) | Licence Ouverte 2.0 | 출처와 갱신일(링크로 대신할 수 있음) |

Copernicus 라이선스 6조의 요구는 이렇다. (a) 일반에 전달할 때 "© DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved." 고지. (b) 가공했으면 앞에 "produced using Copernicus WorldDEM-30"를 붙인 형태. (c) 면책 문장 "The organisations in charge of the Copernicus programme by law or by delegation do not incur any liability for any use of the Copernicus WorldDEM-30"(번역 가능)를 고지에 포함. (d) 공식 승인을 받은 것처럼 보이지 않게 할 것.

### 현재 화면 표기로 충분한가

현재 표기는 패널의 "지도 안내와 출처" 안에 있는 `#terrain-note`다: "지형 © Mapterhorn", Mapterhorn 원천 목록 링크, Copernicus 고지문, ASTER, TINITALY, Natural Earth.

**판단: Mapterhorn이 안내하는 최소 요건(전체 목록 링크)은 채우고 있다. 다만 아래 네 가지가 빠져 있어 보완을 권한다.**

1. 범위 안에 있는 원천 넷의 이름이 없다: 키프로스 토지측량국, Regione Siciliana, Regione Autonoma della Sardegna, IGN(코르시카). 일부 원천만 이름으로 적은 상태라, 적을 거면 범위 안의 것을 다 적는 편이 일관된다. 바울의 여정(키프로스, 시칠리아)에서 실제로 화면에 나온다.
2. Copernicus 6조 (c)의 면책 문장이 없다.
3. Copernicus 고지가 (a) 형태다. 우리는 음영과 3D로 가공해 보여 주므로 (b) "produced using …" 형태가 더 맞다.
4. "높이 배율 1배"라는 문구는 무대에서 2배·3배를 고르면 틀린 말이 된다. 무대는 자기 표기를 따로 낸다(구간 2).

무대 안에는 구간 10에서 반영했다. 패널의 `web/index.html`은 공용 파일이라 고치지 않았다. 아래가 LEAD가 바꿀 두 줄이다(142·143번째 줄, `#terrain-note` 안).

바꿀 줄:

```html
        <p>Copernicus DEM © DLR e.V. 2010–2014 and © Airbus Defence and Space GmbH 2014–2018, provided under COPERNICUS by the European Union and ESA. All rights reserved. Accessed via OpenTopography and AWS Open Data.</p>
        <p>ASTER GDEM courtesy of METI and NASA, processed by 4cast LTD using VTbuilder. TINITALY © INGV, CC BY 4.0. 해안선·강·호수: Natural Earth (Public Domain).</p>
```

바꾼 뒤의 줄:

```html
        <p>Produced using Copernicus WorldDEM-30 © DLR e.V. 2010–2014 and © Airbus Defence and Space GmbH 2014–2018 provided under COPERNICUS by the European Union and ESA; all rights reserved. Accessed via OpenTopography and AWS Open Data. 법이나 위임에 따라 Copernicus 프로그램을 맡은 기관들은 Copernicus WorldDEM-30의 어떤 사용에 대해서도 책임을 지지 않습니다.</p>
        <p>ASTER GDEM courtesy of METI and NASA, processed by 4cast LTD using VTbuilder. TINITALY 1.1 © INGV, © Regione Siciliana, © Regione Autonoma della Sardegna, Cyprus DTM 2019 © 키프로스 토지측량국: <a href="https://creativecommons.org/licenses/by/4.0/deed.ko" target="_blank" rel="noopener noreferrer">CC BY 4.0</a>. RGE ALTI®·LiDAR HD © IGN(코르시카), Licence Ouverte 2.0. 높이 자료는 음영과 3D로 가공했습니다. 해안선·강·호수: Natural Earth (Public Domain).</p>
```

"높이 배율 1배"가 든 140번째 줄은 그대로 둔다. 패널 지도에는 맞는 말이고, 무대는 과장한 배율을 자기 머리글에 따로 밝힌다.
바꾼 뒤의 문구를 390px 폭의 패널에 넣어 보았고 가로로 넘치지 않았다. `spikes/*/verify`의 검사 가운데 이 문구에 기대는 것은 없다.

원천 목록은 Mapterhorn이 타일을 갱신할 때 바뀔 수 있다. 그래서 이름 나열은 보조이고, 목록 페이지 링크가 기준이다.

## 자료와 라이브러리

새로 들인 자료나 라이브러리는 없다. 이미 있던 것만 썼다: MapLibre GL JS 5.20.0(`web/vendor/`, BSD-3-Clause)의 `color-relief`·`sky`·지형 과장, Mapterhorn 지형 타일(원천과 라이선스는 위 조사), Natural Earth(퍼블릭 도메인).

## 하지 않은 것과 이유

- **광역 장면의 구 표시(`globe`)를 무대에 넣지 않았다.** 시험한 결과와 이유는 구간 8에 있다. 그래서 지시서의 완료 기준 가운데 "`lab.terrain.mjs`의 구 표시 검사"는 없고, 사진을 다시 만드는 `verify/globe.mjs`가 그 자리를 대신한다.
- 세계 육지 자료를 저장소에 들이지 않았다(구간 6의 표).
- 간단 지도(SVG)를 무대에 띄우지 않았다(위 구간 1 참고).
- 무대를 방문 기록에 넣지 않았다(뒤로 가기로 닫히지 않는다). 기존 패널·성경 찾기도 방문 기록을 쓰지 않으므로 같은 방식을 따랐다.

## 알려진 한계

- 패널 지도는 범위 밖을 가리지 않는다(표시가 없을 때의 화면을 바꾸지 않기 위해서). 패널에서도 55°까지 기울이면 광역 장면의 먼 쪽이 바다색으로 보인다. 채택할 때 `mask: true`를 패널에도 쓰면 같은 방식으로 가려진다.
- 실제 휴대전화에서의 부하는 재지 못했다(위 성능 절).
- 무대에서 버튼을 빠르게 연달아 누르면 뒤의 움직임이 앞의 움직임을 끊는다(예: 돌리는 중에 기울이기를 누르면 돌리기가 중간에 멈춘다).

- **지형을 만드는 도중에 테마를 바꾸면 지도가 앞의 색으로 남는다**(구간 7에서 찾음, 기본 동작). `theme()`가 `load` 전에는 바로 돌아가기 때문이다. 패널을 연 채로 새로 고치고 1초 안에 테마를 바꿀 때만 생긴다.
  표시가 없을 때의 동작이라 고치지 않았다. 제안: `terrain.js`의 `load` 처리에서 만들 때의 테마와 지금 테마가 다르면 `this.theme()`를 부른다.

- 기존 `terrain.js`의 `theme()`는 테마를 바꿀 때 `setTerrain(null)`을 거치므로 DEM을 다시 요청하고, 그때 화면에 있던 타일이 `reloading` 상태에 머문다(위 구간 3과 같은 현상). 표시가 없을 때의 동작이라 이 Track에서는 고치지 않았다. null을 거치지 않고 `setTerrain`을 다시 부르면 둘 다 피할 수 있다(구간 2에서 확인).

## 순호 님이 판정할 것

1. **무대의 시작값**: 고도 색 켬 + 짙은 음영 + 높이 2배 + 60° + 하늘 켬으로 둘지, 과장 없는 1배로 시작할지.
2. **고도 색의 색조**: 해수면 아래를 회녹색으로 한 것이 물색과 헷갈리지 않는지, 전체 색조가 본문 화면과 어울리는지(`stage-luke10-light.jpg`, `stage-luke10-dark.jpg`).
3. **짙은 음영을 패널 지도에도 쓸지**: 지금은 무대에서만 쓴다. 패널에서도 "지형 보기"가 읽히게 하려면 같은 값을 패널에 적용하면 된다(`relief: 'bold'`).
4. **범위 밖 처리 방식**: 지금은 중립색으로 가린다(자료 추가 없음). 대륙의 윤곽이 보이는 쪽이 낫다면 세계 육지 자료(gzip 28KB)를 들일 수 있다(구간 6의 표). 그리고 **패널 지도에도 같은 가리기를 켤지**.
5. **Mapterhorn 출처 표기 보완안**을 `web/index.html`에 반영할지(위 조사 절).
6. 무대를 닫으면 무대에서 고른 지명을 원래 선택으로 되돌리는 동작이 맞는지(지금은 "읽던 자리로 정확히 복귀"를 따랐다).

## 노션 반영 필요

- Spike 13(지도 무대)의 진행 상황(구간 1~5 완료, 범위 밖 처리와 구 표시 남음)과 판정 결과.
- 중간 판정: 지형을 읽히게 하는 것은 고도 색과 짙은 음영이고, 높이 과장은 좁은 장면에서만 도움이 된다.
- Mapterhorn 출처 표기 보완안의 채택 여부.
