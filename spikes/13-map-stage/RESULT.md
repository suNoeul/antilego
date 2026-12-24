# Spike 13 — 지도 무대 (Track A1)

- 실험 기능 이름: `stage` (`?lab=stage`) · 브랜치 `antilego/a1-map-stage`
- 검증할 질문: **기울인 화면에서 산과 골짜기가 한눈에 읽히는가.**
- 이 Spike의 코드는 순호 님의 2026-12-24 지시(Codex 한도 소진)에 따라 Claude가 작성했다.
- 상태: 구간별로 쌓는 중이다. 아래 "진행" 표가 현재 상태다.

## 진행

| 구간 | 내용 | 상태 |
|---|---|---|
| 1 | 무대 보기를 여닫는 최소 시연과 검사 | 완료 |
| 2 | 높이 과장 1·2·3배와 화면 표기 | 완료 |
| 3 | 음영 다시 맞추기, 고도에 따른 옅은 색 | 완료 |
| 4 | 하늘과 지평선, 더 큰 기울기 | 완료 |
| 5 | 광역 장면의 구 표시 시험 | 예정 |
| 6 | 비교 스크린샷, 성능 기록, 판정과 추천 기본값 | 예정 |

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
- 무대는 **2배로 시작한다**(임시 기본값. 구간 6에서 비교 스크린샷을 보고 추천 기본값을 정한다). 고른 배율은 무대를 다시 열어도 유지되고, 새로 고치면 처음 값으로 돌아간다.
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
- 눈으로 본 결과(1280×720, 높이 2배 + 짙은 음영 + 고도 색): 누가복음 10장에서 요단 골짜기·산지·해안 평야가 한눈에 갈리고, 사사기 13장처럼 좁은 장면에서도 능선과 골짜기가 읽힌다. 비교 스크린샷은 구간 6에서 남긴다.

### 구간 4 — 하늘과 지평선, 더 큰 기울기

- 무대에서만 **최대 기울기를 78°**로 올린다(패널은 55° 그대로). 닫을 때 시점을 되돌린 뒤 55°로 낮춘다. 85°까지 눕혀 보면 땅보다 하늘이 많아져서 78°에서 막았다.
- 무대는 **60° 기울인 구도**로 시작한다(구간 1~3에서는 50°). "기울이기" 버튼은 위에서 보기(0°)와 60°를 오간다. 더 눕히려면 Ctrl+드래그, 두 손가락 끌기, Shift+↑를 쓴다.
- **하늘과 안개**(`sky: true`): MapLibre의 `sky`로 하늘색·지평선색·안개색을 정했다. 60° 이상 기울이면 먼 땅이 안개로 옅어지며 지평선이 생긴다. 라이트·다크에 따로 값을 뒀고 대기 효과(`atmosphere-blend`)는 껐다. 닫으면 하늘을 지운다.
- **방향 돌리기** 버튼(↺ ↻, 30°씩)을 넣었다. 골짜기를 다른 쪽에서 볼 수 있다. "처음 구도"는 장면 범위에 다시 맞추고 북쪽을 위로, 60°로 돌린다.

## 성능 (중간 기록)

실제 타일 검사(`lab.terrain.mjs`, 누가복음 10장, 1280×720, 캐시 끔, M4 Pro의 헤드리스 Chrome)에서 잰 값이다. 모바일 폭과 나머지 장은 구간 6에서 잰다.

- 무대를 열고 다 그려질 때까지: 약 0.5초(515ms).
- 지형 타일 요청 누계: 패널 지도와 무대 열기까지 62건 → 고도 색을 껐다 켠 뒤 80건 → 78°로 눕힌 뒤 101건.
  고도 색의 전용 소스와 큰 기울기(먼 땅까지 보임)가 요청을 늘린다. 같은 주소라 브라우저 캐시가 켜져 있으면 대부분 캐시에서 온다.

## 검사

- `spikes/13-map-stage/verify/lab.unit.mjs` (항상): 36건(하늘 포함). 기본 보기의 스타일(레이어 순서, 소스, 음영 값)이 예전과 같은지, 배율이 지형 배율만 바꾸는지, 고도 색 레이어의 자리와 눈금(0m 투명, 오름차순), 잘못된 값이 기본으로 돌아가는지.
- `spikes/13-map-stage/verify/lab.terrain.mjs` (`--terrain`, 실제 타일): 18건(78°까지 기울고 그 이상은 막는지 포함). 무대가 2배로 시작하고 밝히는지, 지형 높이가 배율만큼 커지는지(예루살렘 692 / 1,385 / 2,077m), 배율을 바꿔도 타일을 다시 받지 않는지, 고도 색을 켜고 꺼도 지형이 유지되고 다 그려지는지, 닫으면 시점·1배·예전 음영으로 돌아오는지.
- `spikes/13-map-stage/verify/lab.browser.mjs` (기본 실행, 외부망 없음): 49건(최대 기울기·하늘·방향 돌리기와 닫은 뒤 복구 포함). 열기와 닫기, 읽던 자리 복귀, 키보드, 움직임 줄이기, 지형 실패, 장 이동, 모바일 폭(390px), 간단 지도에서 숨김.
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

보완안(공용 파일 `web/index.html`의 문구이므로 이 Track에서는 고치지 않았다. LEAD가 반영 여부를 정한다):

> Copernicus DEM: produced using Copernicus WorldDEM-30 © DLR e.V. 2010–2014 and © Airbus Defence and Space GmbH 2014–2018 provided under COPERNICUS by the European Union and ESA; all rights reserved. Copernicus 프로그램을 맡은 기관들은 이 자료의 어떤 사용에 대해서도 책임을 지지 않습니다.
> ASTER GDEM courtesy of METI and NASA(4cast LTD 가공). TINITALY © INGV, 키프로스 토지측량국(Cyprus DTM 2019), Regione Siciliana, Regione Autonoma della Sardegna: CC BY 4.0. IGN(RGE ALTI·LiDAR HD, 코르시카): Licence Ouverte 2.0.

원천 목록은 Mapterhorn이 타일을 갱신할 때 바뀔 수 있다. 그래서 이름 나열은 보조이고, 목록 페이지 링크가 기준이다.

## 하지 않은 것과 이유

- 간단 지도(SVG)를 무대에 띄우지 않았다(위 구간 1 참고).
- 무대를 방문 기록에 넣지 않았다(뒤로 가기로 닫히지 않는다). 기존 패널·성경 찾기도 방문 기록을 쓰지 않으므로 같은 방식을 따랐다.

## 알려진 한계

- 기존 `terrain.js`의 `theme()`는 테마를 바꿀 때 `setTerrain(null)`을 거치므로 DEM을 다시 요청하고, 그때 화면에 있던 타일이 `reloading` 상태에 머문다(위 구간 3과 같은 현상). 표시가 없을 때의 동작이라 이 Track에서는 고치지 않았다. null을 거치지 않고 `setTerrain`을 다시 부르면 둘 다 피할 수 있다(구간 2에서 확인).

- 기존 검사 `spikes/10-terrain/verify/context-browser.mjs`의 "mobile: Ps.23 시대 불특정이면 생략" 1건이 이 브랜치를 손대기 전에도 실패했다(`--terrain` 실행, 53/54). 이 Track의 파일이 아니라서 고치지 않았다. `run.mjs --terrain`은 이 실패에서 멈추므로 그 뒤의 `lab.terrain.mjs`는 직접 실행해 확인한다.

## 순호 님이 판정할 것

- (구간이 쌓이면 채운다)

## 노션 반영 필요

- Spike 13(지도 무대)의 진행 상황과 판정 결과.
- Mapterhorn 출처 표기 보완안의 채택 여부.
