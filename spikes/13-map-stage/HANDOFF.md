# Spike 13 (A1 지도 무대) — 인계 메모

이어받는 Worker는 이 파일과 작업 폴더만 보고 이어서 일한다. 지시서는 `_briefs/COMMON.md`, `_briefs/A1.md`, `_briefs/USAGE.md`다.
구간을 마칠 때마다 이 파일의 "지금까지 한 일"과 "남은 일"을 고친다. 트랙이 끝나면 이 파일을 지운다(내용은 RESULT.md로 옮긴다).

## 지금까지 한 일

- **구간 1 (커밋됨)**: 무대 보기 여닫기. `web/lab/stage.js`, `web/lab/stage.css`, 검사 `verify/lab.browser.mjs`(34건, 외부망 없음)와 드라이버 `verify/stage-driver.mjs`.
  `web/terrain.js`와 공용 파일은 아직 손대지 않았다.
- **구간 2 (커밋됨)**: 높이 과장 1·2·3배. `web/terrain.js`에 `DEFAULT_LOOK`, `lookOf()`, `terrainStyle(…, look)`, `TerrainMap.look`, `setLook(patch)`를 더했다(기본 동작 그대로).
  무대는 2배로 시작하고 닫으면 패널 지도를 1배로 되돌린다. 검사 `lab.unit.mjs`(19건), `lab.terrain.mjs`(12건, 실제 타일), `lab.browser.mjs`(39건).
  MapLibre 확인: `setTerrain`을 null 없이 다시 부르면 DEM을 다시 받지 않는다. `queryTerrainElevation()`은 배율이 곱해진 절대 높이를 준다.
- **구간 3 (커밋됨)**: 짙은 음영(`relief: 'bold'`)과 고도 색(`tint: true`, `color-relief`, 전용 DEM 소스 `tint`, `TINT_STOPS` 라이트·다크, `tintStops()`), 무대의 "고도 색" 버튼과 범례.
  검사 `lab.unit.mjs` 32건, `lab.browser.mjs` 45건, `lab.terrain.mjs` 16건.
  **함정**: 이미 타일을 받은 raster-dem 소스에 `addLayer`·`setLayoutProperty`를 하면 MapLibre가 그 소스를 다시 읽고 타일이 `reloading`에 머문다(`map.loaded()`가 끝내 false). 그래서 색 레이어는 켤 때 새 소스를 만든다.
- **구간 4 (커밋됨)**: 하늘·안개(`sky: true`, `SKY` 라이트·다크), 무대에서만 최대 기울기 78°(`map.setMaxPitch`, 닫을 때 원래 값), 시작 기울기 60°, 방향 돌리기 버튼, "처음 구도".
  검사 `lab.unit.mjs` 36건, `lab.browser.mjs` 49건, `lab.terrain.mjs` 18건.
- **구간 5 (커밋됨)**: 비교 스크린샷 21장(`shots/`, JPEG)과 성능 기록(`shots/perf.json`), 만드는 스크립트 `verify/shots.mjs`, RESULT.md의 중간 판정·추천 기본값·판정 항목.
- **구간 6 (커밋됨, 다른 Worker가 이어받음)**: 범위 밖 가리기(`mask: true`, 레이어 `outside`·`outside-edge`), 카스피해 덮기(`caspianSea()`, 레이어 `caspian`), 광역 장면 45°, 범례의 "자료 범위 밖" 줄,
  느린 CI 러너에서 실패하던 대기 방식 고침(`stage-driver.mjs`의 `settle()`), `shots.mjs [이름 일부]`.
- **Mapterhorn 조사 (끝남)**: RESULT.md의 "조사" 절에 모두 적었다. 다시 조사할 필요 없다.
- **기준선**: 손대기 전 기본 검사는 3,258건 통과(exit 0). `--terrain`은 comparison 44/44, browser 33/33, context-browser 53/54로 **원래부터 1건 실패**한다
  ("mobile: Ps.23 시대 불특정이면 생략"). 남의 파일이라 고치지 않는다. 최종 보고에 적는다.

## 내린 판단과 이유

1. **무대는 `<dialog>.showModal()`이고, 패널의 `#terrain-map` 노드를 옮겨 쓴다.** 지도를 새로 만들면 GPU 컨텍스트·타일 캐시가 둘이 되고 A2(여정)가 `app.terrain.map`에 올린 레이어가 무대에 안 보인다.
   패널은 뒤에서 열린 채 둔다(`state.open`이 false면 `terrain.js`의 `layoutLabels()`가 멈춘다).
2. **무대 안의 지명 선택은 `history.replaceState` + 직접 만든 `hashchange`로 처리하고 닫을 때 되돌린다.** `location.hash`를 바꾸면 방문 기록이 늘어 "읽던 자리로 정확히 복귀"가 깨진다.
   `terrain.js`의 지명 버튼 클릭은 무대(dialog)의 capture 단계에서 가로챈다. 그래서 `terrain.js`에 선택용 틈을 낼 필요가 없었다.
3. **Esc는 document의 capture 단계에서 잡는다.** `app.js`의 Esc 처리(패널 닫기)가 document에 걸려 있어서, 무대만 닫히게 하려면 먼저 잡아 전파를 끊어야 한다.
4. **지형을 못 쓰면 버튼을 숨긴다**(CSS `.map-wrap:not(.terrain-ready) .stage-open`). SVG 지도를 무대에 띄우려면 공용 `app.js`의 `mapSize()`를 고쳐야 해서 택하지 않았다.
5. **지형 실패 감지는 `#map-wrap`의 class 변화 관찰**로 한다. `app.js`는 실패할 때 알림(`antilego:terrain`)을 보내지 않는다.
6. 무대의 버튼 키우기는 `(pointer: coarse), (max-width: 899px)`에 건다. 헤드리스 검사에서 `pointer: coarse`만으로는 좁은 폭을 보장하지 못한다.

## 남은 일 (이 순서로, 구간마다 전체 검사 뒤 커밋)

### 구간 7 — 다른 실험 기능을 위한 진입점 (LEAD가 A2의 요청을 전함)
- 시점 유지: 장이 바뀌면 `fit(false)`가 카메라를 되돌린다. 실험 기능이 자동 맞춤을 잠시 끄고 켜는 선택 사항(예: `terrain.holdView(true|false)`). 기본 동작은 그대로.
- 덧그리기 진입점: `map.on('error')`가 지형 전체를 내린다. 실험 기능이 자기 소스와 레이어를 안전하게 더하고 빼는 진입점. 오류가 나면 그 덧그림만 버린다. 무대에서도 유지되어야 한다.
- 클래스 이름 `.terrain-label:not(.is-region)`을 바꾸지 않는다(A2가 CSS로 숨긴다).
- 사용법은 RESULT.md에 "다른 실험 기능을 위한 진입점" 항목으로 적는다. `lab.unit.mjs`와 `lab.terrain.mjs`에 검사를 넣는다.

### 구간 8 — 광역 장면의 구 표시
- `map.setProjection({ type: 'globe' })`. 광역 장면(사도행전 27장처럼 경도 폭이 큰 장)에서만 "구 보기" 버튼을 보인다.
- 구에서는 3D 지형을 끄는 편이 낫다("terrain is not fully supported on vertical perspective projection" 경고, 안개 미지원). 광역에서는 3D 높이가 어차피 안 보인다.
- **자료 한계**: 육지(Natural Earth 10m)가 `[8,24,50,43]`으로 잘려 있어 구에서는 네모난 땅만 뜬다. 세계 육지(Natural Earth 1:110m, 퍼블릭 도메인,
  `https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_110m_land.geojson`)를 `web/data/lab/stage/`에 두고 구를 켤 때만 불러오는 안을 생각했다.
  내려받을 때 User-Agent에 개인 정보를 넣지 않는다(`spikes/01-web-prototype/fetch_geo.sh`의 UA를 그대로 쓰지 말 것).
  `maxBounds`도 풀어야 한다(`map.setMaxBounds(null)`, 닫을 때 복구). 잘린 경계선(`coast` 레이어)이 직선으로 보이는 문제도 있다.
- 시간이 모자라면: 구 표시는 시험만 하고 "기본으로 쓰지 않는다"는 판단과 근거(스크린샷)를 RESULT.md에 적는 것으로 닫는다.

### 구간 9 — 기존 지형 검사의 실패 한 건
- `spikes/10-terrain/verify/context-browser.mjs`의 "mobile: Ps.23 시대 불특정이면 생략". 원인을 조사해 낡은 검사면 고치고, 앱의 결함이면 RESULT.md에 제안으로 남긴다. 고친 뒤 `--terrain` 전체를 끝까지 돌린다.

### 구간 10 — 무대의 출처 표기 보완
- RESULT.md의 보완 문구(범위 안 원천 4곳, Copernicus 면책 문장)를 무대 화면 안에 넣는다. `web/index.html`은 건드리지 않고, 바꿀 줄과 바꾼 뒤의 줄을 RESULT.md에 적는다.

### 마지막 구간 — 최종 정리
- RESULT.md의 상태 줄과 진행 표를 고치고, 이 HANDOFF.md를 지운다.
- 스크린샷 찍는 법: 무대를 연 뒤 `__antilego.terrain.map.once('idle', …)`를 기다렸다가 `Page.captureScreenshot`. 테마는 `#btn-theme`을 눌러 바꾼다.
  보기는 `#stage [data-x="3"]`, `#stage-tint`를 눌러 바꾼다. 크기를 줄이려면 960×600쯤으로 찍는다.
- RESULT.md의 "순호 님이 판정할 것"에 넣을 후보: 무대의 기본값(지금은 높이 2배 + 짙은 음영 + 고도 색 + 하늘 + 60°), 짙은 음영을 패널 지도에도 쓸지,
  Mapterhorn 출처 표기 보완안, 구 표시를 둘지.
- 스크린샷·성능·중간 판정은 구간 5에서 했다. 보기를 바꾸면 `verify/shots.mjs`를 다시 돌려 스크린샷과 RESULT.md의 수치를 맞춘다.
- 내가 띄운 서버와 브라우저만 끈다. 8765 포트는 건드리지 않는다.

## 도구와 주의

- 검사 한 건만 돌리기: 미리보기 서버(`python3 -m http.server 8771 --bind 127.0.0.1 --directory web`)와 디버그 포트를 연 헤드리스 Chrome을 띄우고
  `CDP_PORT=<포트> WEB_ORIGIN=http://127.0.0.1:8771 node spikes/13-map-stage/verify/lab.browser.mjs`.
- 전체 검사: `node spikes/11-reading-context/verify/run.mjs`(약 2분), 지형은 `--terrain`.
- 같은 주소로 `Page.navigate`하면 새로 읽지 않는다. `about:blank`를 거친다.
- `terrain.js`는 MapLibre의 `error` 이벤트가 한 번이라도 나면 지형을 통째로 내리고 간단 지도로 바꾼다. 무대에서 레이어·투영을 바꿀 때 잘못된 값을 넣으면 지형이 사라진다.
