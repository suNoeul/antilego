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

### 구간 4 — 하늘과 지평선, 더 큰 기울기
- 보기(look)에 `sky: false`를 더하는 방식으로 잇는다(`DEFAULT_LOOK`, `lookOf`, `setLook`, `theme()`). 최대 기울기는 보기가 아니라 무대가 `map.setMaxPitch()`로 올리고 닫을 때 `MAX_PITCH`(55)로 되돌린다.
- `map.setMaxPitch(78)`(85는 너무 눕고 하늘이 많다). 닫을 때 55로 되돌린다. 안개는 기울기 60° 이상에서만 보인다.
- 탐색한 하늘(라이트): `sky-color #c9dbe4, horizon-color #f1ece0, fog-color #f3eee3, fog-ground-blend .55, horizon-fog-blend .7, sky-horizon-blend .8, atmosphere-blend 0`.
  `map.setSky(undefined)`로 끈다.
- 무대 시작 기울기를 60° 근처로 올리고, 방향 돌리기 버튼을 넣는다.

### 구간 5 — 광역 장면의 구 표시
- `map.setProjection({ type: 'globe' })`. 광역 장면(사도행전 27장처럼 경도 폭이 큰 장)에서만 "구 보기" 버튼을 보인다.
- 구에서는 3D 지형을 끄는 편이 낫다("terrain is not fully supported on vertical perspective projection" 경고, 안개 미지원). 광역에서는 3D 높이가 어차피 안 보인다.
- **자료 한계**: 육지(Natural Earth 10m)가 `[8,24,50,43]`으로 잘려 있어 구에서는 네모난 땅만 뜬다. 세계 육지(Natural Earth 1:110m, 퍼블릭 도메인,
  `https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_110m_land.geojson`)를 `web/data/lab/stage/`에 두고 구를 켤 때만 불러오는 안을 생각했다.
  내려받을 때 User-Agent에 개인 정보를 넣지 않는다(`spikes/01-web-prototype/fetch_geo.sh`의 UA를 그대로 쓰지 말 것).
  `maxBounds`도 풀어야 한다(`map.setMaxBounds(null)`, 닫을 때 복구). 잘린 경계선(`coast` 레이어)이 직선으로 보이는 문제도 있다.
- 시간이 모자라면: 구 표시는 시험만 하고 "기본으로 쓰지 않는다"는 판단과 근거(스크린샷)를 RESULT.md에 적는 것으로 닫는다.

### 구간 6 — 마무리
- `spikes/13-map-stage/shots/`: 과장 1·2·3배 × 고도 색 켬·끔 비교, 네 장(Judg 13, Josh 10, Acts 27, Luke 10)의 라이트·다크·모바일(390px).
- 성능: 무대를 처음 여는 데 걸린 시간, 타일 요청 수, 모바일 폭의 부하.
- RESULT.md: "어느 설정에서 지형이 읽히는가" 판정과 추천 기본값, 순호 님이 판정할 항목.
- 내가 띄운 서버와 브라우저만 끈다. 8765 포트는 건드리지 않는다.

## 도구와 주의

- 검사 한 건만 돌리기: 미리보기 서버(`python3 -m http.server 8771 --bind 127.0.0.1 --directory web`)와 디버그 포트를 연 헤드리스 Chrome을 띄우고
  `CDP_PORT=<포트> WEB_ORIGIN=http://127.0.0.1:8771 node spikes/13-map-stage/verify/lab.browser.mjs`.
- 전체 검사: `node spikes/11-reading-context/verify/run.mjs`(약 2분), 지형은 `--terrain`.
- 같은 주소로 `Page.navigate`하면 새로 읽지 않는다. `about:blank`를 거친다.
- `terrain.js`는 MapLibre의 `error` 이벤트가 한 번이라도 나면 지형을 통째로 내리고 간단 지도로 바꾼다. 무대에서 레이어·투영을 바꿀 때 잘못된 값을 넣으면 지형이 사라진다.
