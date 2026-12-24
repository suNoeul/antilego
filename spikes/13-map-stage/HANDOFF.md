# Spike 13 (A1 지도 무대) — 인계 메모

이어받는 Worker는 이 파일과 작업 폴더만 보고 이어서 일한다. 지시서는 `_briefs/COMMON.md`, `_briefs/A1.md`, `_briefs/USAGE.md`다.
구간을 마칠 때마다 이 파일의 "지금까지 한 일"과 "남은 일"을 고친다. 트랙이 끝나면 이 파일을 지운다(내용은 RESULT.md로 옮긴다).

## 지금까지 한 일

- **구간 1 (커밋됨)**: 무대 보기 여닫기. `web/lab/stage.js`, `web/lab/stage.css`, 검사 `verify/lab.browser.mjs`(34건, 외부망 없음)와 드라이버 `verify/stage-driver.mjs`.
  `web/terrain.js`와 공용 파일은 아직 손대지 않았다.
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

### 구간 2 — 높이 과장 1·2·3배
- `web/terrain.js`에 선택 사항을 더한다. **기본값은 지금과 한 글자도 다르지 않게**(기존 `spikes/10-terrain/verify/unit.mjs`가 `style.terrain.exaggeration === 1`, `MAX_PITCH === 55` 등을 본다).
  제안: `export const DEFAULT_LOOK = Object.freeze({ exaggeration: 1, relief: 'calm', tint: false, sky: false })`,
  `terrainStyle(layers, colors, regions = [], look = DEFAULT_LOOK)`, `TerrainMap`에 `look` 속성과 `setLook(patch)`.
  `theme()`가 `exaggeration: 1`을 박아 두고 있으니 `this.look`을 쓰게 고친다.
- MapLibre 5.20 확인 사항: `map.setTerrain({ source: 'elevation', exaggeration: n })`을 **null을 거치지 않고** 부르면 타일을 다시 받지 않고 지형과 렌더 캐시만 새로 만든다.
  `setTerrain(null)` 뒤에 다시 켜면 `tileManager.reload()`가 돌아 DEM을 다시 요청한다(기존 `theme()`가 그렇게 한다).
- 무대에 "높이 [1배][2배][3배]" 선택(radiogroup)과 표기 "현대 지형 참고 · 고대 지형 복원 아님 · 높이 2배 과장"(`#stage-note`, role=status).
  닫을 때 `setLook(DEFAULT_LOOK)`으로 패널 지도를 원래대로 돌린다.
- `verify/lab.terrain.mjs`(실제 타일)를 만든다: `map.queryTerrainElevation()`이 과장 배율만큼 커지는지(값에 배율이 곱해져 나온다).
  참고 실측(1배): 사해 −432, 갈릴리 −213, 여리고 −255, 예루살렘 745, 헤브론 909, 지중해 0(해저 지형 없음).
- `verify/lab.unit.mjs`: 기본 look의 `terrainStyle` 결과가 look 인자를 안 준 결과와 같은지(JSON 비교).

### 구간 3 — 음영 다시 맞추기, 고도 색
- 음영: 탐색에서 좋았던 값은 `hillshade-exaggeration .8`, 그림자 `#4e5440`, 하이라이트 `#ffffff`(라이트). 지금 값(.4, `#777c60`)은 기울여도 평면과 구분이 안 된다.
  방향 315, anchor `map`은 그대로 둔다. `hillshade-method`의 `igor`는 standard와 비슷했고 `multidirectional`은 선명하지만 어수선했다. 다크 테마 값은 아직 안 맞췄다.
- 고도 색: MapLibre 5.20에 `color-relief` 레이어가 있다(`color-relief-color`가 `["elevation"]` 보간, `color-relief-opacity`). `relief` 소스를 쓰고 `relief`(hillshade) 레이어 **앞**에 넣는다.
  **0m에서 투명**해야 바다가 비친다(지중해가 정확히 0). 탐색한 라이트 램프(불투명도 .7):
  `-430 #7f9c98, -200 #a3b9ae, -20 #c6d3c2, 0 rgba(214,222,196,0), 1 #d6dec4, 200 #e1e3c9, 500 #ede5c8, 900 #e6d2ab, 1500 #d6ba92, 2500 #c4a688, 3500 #e9e4dc`.
  고칠 점: 해수면 아래 색이 물색과 비슷하다(회녹색 쪽으로 옮길 것). 좁은 장면(사사기 13장, 200~400m)은 색 차이가 작다(0~1000m 구간을 더 잘게).
  다크 테마 램프와 범례(같은 램프로 만든 CSS 그라디언트)가 필요하다.
- 검사: 색 레이어가 켜지고 꺼지는지, 사해 근처 화면 픽셀이 켰을 때 달라지는지.

### 구간 4 — 하늘과 지평선, 더 큰 기울기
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
