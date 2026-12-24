# Spike 14 여정 따라 읽기 — 인계 (2026-12-24, A2)

사용량 확인에서 `STOP=yes`(Fable 주간 60%)가 나와 구간 4에서 멈췄다. 판단의 근거와 결과는 `RESULT.md`에 있다. 여기에는 이어서 할 일만 적는다.

## 지금 상태

| 커밋 | 내용 |
|---|---|
| `ea65fbf` 구간 1 | 여정 5개(51장면) 데이터, 위치 근거(`place-evidence.json`), `lab.unit.mjs` |
| `1199112` 구간 2 | 진입점, 장면 블록, 장면 이동(`web/lab/journey.js`·`.css`), `lab.browser.mjs` |
| `f777b04` 구간 3 | 지도의 번호 표시와 순서 선(`web/lab/journey/map.js`) |
| 구간 4 (이 커밋) | 간단 지도의 장면 사이 이동, 가장자리 표시 보정(LEAD 의견), 지형 이동 코드(꺼 둠) |

- 전체 검사 통과: `Journey unit: 1085 PASS`, `Journey browser: 48/48 PASS`, 기존 검사 숫자 그대로.
- 공유 파일과 `terrain.js`, 기본 데이터는 고치지 않았다. `?lab=journey`가 없으면 아무것도 달라지지 않는다.
- **검사하지 못한 것**: 지형 지도 위의 모든 것(표시 층이 지도를 따라오는지, 장면 사이 이동). 실제 타일 검사를 한 번도 돌리지 못했다.

## 남은 일 (이 순서로)

### 1. 지형 지도 검증 → 이동 켜기

1. `spikes/14-journeys/verify/lab.terrain.mjs`를 쓴다. 틀은 `spikes/10-terrain/verify/context-browser.mjs`(07의 `cdp.mjs`, `tiles.mapterhorn.com`과 127.0.0.1만 통과).
   주소는 `/?lab=journey&journeyfly=1#Judg.13`, 패널을 열고 `__antilego.terrainActive()`와 `__labJourney.J.hooks.start`를 기다린다.
2. 볼 것:
   - `__labJourney.start("samson", 0)` 뒤 `.journey-mark` 5개, 지금 표시가 `#map-wrap` 안, 기본 표지(`.terrain-label:not(.is-region)`)는 숨김.
   - 시작 전후로 `map.getStyle().layers.length`와 소스 개수가 같다(추가하지 않음). 끝까지 `__antilego.terrainActive()`가 참이다(지도 오류가 나면 `terrain.js`가 지형을 내린다).
   - `step(1)`로 도착한 순간 `map.isMoving()`이 참, 멈춘 뒤 앞·지금·다음 표시가 지도 안.
   - 장이 바뀌는 장면(13→14장)에서 이동이 끊기지 않는다: 기본 코드가 `fit(false)`로 시점을 되돌린 뒤 `flyTerrain`이 `jumpTo(떠나기 전 시점)` → `flyTo`를 한다.
   - 기울기 유지: `map.jumpTo({ pitch: 50 })` 뒤 다음 장으로 넘겨도 `getPitch()`가 50 근처.
   - `Emulation.setEmulatedMedia`로 `prefers-reduced-motion: reduce` → 도착한 순간 `isMoving()`이 거짓.
   - "읽던 곳으로" 뒤 표시 층이 사라지고 기본 표지가 돌아온다. 모바일 390px에서 가로 넘침 없음.
3. 통과하면 `web/lab/journey/map.js`의 `TERRAIN_FLIGHT`를 기본으로 켠다(`!== '0'`). `node spikes/11-reading-context/verify/run.mjs --terrain`.
4. 지형 화면 캡처(밝게·어둡게·모바일)를 `shots/`에 더하고 `RESULT.md`의 검증 질문 답을 고친다.

살펴볼 위험: `cameraForBounds`는 기울기를 계산에 넣지 않아 기울인 상태에서는 여백이 어긋날 수 있다. `flyTo`의 시간은 거리로 정했다(0.7~2.6초). 표시 층은 `render` 알림마다 다시 그리므로 느린 기기에서 부담이 되는지 본다.

### 2. 나머지 여정 (조사 끝, 초안)

장소 ID는 `web/data/places.json`에서 한글 이름으로 다시 찾는다. 추가한 뒤에는 근거 파일을 다시 만든다:
`OPENBIBLE_ANCIENT=/Users/snow/Workspace/_PERSONAL/Antilego/data/raw/openbible/ancient.jsonl node spikes/14-journeys/build-evidence.mjs` → `index.json`에 추가 → `node spikes/14-journeys/verify/lab.unit.mjs --report`.

- **바울 2차 (행 15:36–18:22)**: 안디옥 → 더베·루스드라 16:1 → 브루기아·갈라디아 16:6(넓은 곳) → 무시아·드로아 16:8 → 사모드라게 16:11 → 빌립보 16:12 → 암비볼리 17:1 → 데살로니가 17:1 → 베뢰아 17:10 → 아덴 17:15 → 아레오바고 17:19 → 고린도 18:1 → 겐그레아 18:18 → 에베소 18:19 → 가이사랴 18:22 → 안디옥 18:22.
  `places.json`에 없는 곳: 네압볼리, 아볼로니아. 기본 한글 표기가 틀린 곳: 사모드라게(`a68750d`), 암비볼리(`a4bdea7`) — `name`에 본문 표기를 적으면 된다.
- **바울 3차 (행 18:23–21:17)**: 갈라디아와 브루기아 18:23 → 에베소 19:1 → 마게도냐 20:1 → 빌립보 20:6 → 드로아 20:6 → 앗소 20:13 → 미둘레네 20:14 → 기오 20:15(`a4c2c75`) → 밀레도 20:15 → 고스 21:1(`a398e5d`) → 두로 21:3 → 가이사랴 21:8 → 예루살렘 21:17.
  없는 곳: 사모, 로도, 바다라, 돌레마이.
- **아브라함 (창 11:31–13:18)**: 갈대아 우르 11:31(703점) → 하란 11:31(922) → 세겜 12:6 → 벧엘 동편 12:8(716) → 남방 12:9(넓은 곳) → 애굽 12:10(넓은 곳) → 남방 13:1 → 벧엘 13:3 → 헤브론 13:18. 소돔·고모라·소알은 500점 미만.
- **여호수아 남부 정복 (수 10)**: 길갈 10:7(556) → 기브온 10:10 → 벧호론 10:10 → 아세가 10:10 → 막게다 10:16(440, 미표시) → 립나 10:29(55, 미표시) → 라기스 10:31 → 에글론 10:34 → 헤브론 10:36 → 드빌 10:38 → 길갈 10:43.
- **다윗의 도피 (삼상 19–27)**: 라마 19:18(미표시), 놉 21:1(미표시), 가드 21:10, 아둘람 굴 22:1, 모압 미스베 22:3(넓은 곳), 헤렛 수풀 22:5(미표시), 그일라 23:5, 마온 황무지 23:25(넓은 곳), 엔게디 23:29(넓은 곳), 바란 광야 25:1(점수 미확인), 하길라산 26:1(미표시), 가드 27:2, 시글락 27:6(미표시). 절반이 미표시라 넣을지는 순호 님 판단(`RESULT.md`).

### 3. 다듬기 (있으면 좋은 것)

- 간단 지도에서 앞뒤 장면이 그 장의 범위 밖일 때의 안내(지금은 지금 장면만 보인다).
- 지도 표시의 키보드 접근(지금은 장면 목록이 대신한다).

## 일할 때 알아 둘 것

- 내 검사만 빨리 돌리기: 서버(`python3 -m http.server 8772 --bind 127.0.0.1 --directory web`)와 전용 headless Chrome(`--remote-debugging-port=<포트>`)을 띄우고
  `WEB_ORIGIN=http://127.0.0.1:8772 CDP_PORT=<포트> SHOTS_DIR=<폴더> node spikes/14-journeys/verify/lab.browser.mjs`. 8765 서버는 다른 프로젝트의 것이니 건드리지 않는다.
- `web/lab/journey/map.js`는 `lab.unit.mjs`가 Node에서 불러온다. 파일 맨 위(모듈 수준)에서 `location`·`document`를 쓰면 단위 검사가 깨진다.
- 장면 블록은 기존 `#story-block` 안에 넣었다(모바일 지도 높이 계산을 그대로 쓰려고). 기본 코드가 그 자리를 비우면 여정이 끝난 것으로 본다.
- `web/data/index.json`은 한 줄짜리 파일이다. `grep`하면 파일 전체가 나온다.
