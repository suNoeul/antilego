# Spike 21 — UI 없는 코어, CLI, MCP 서버

2026-12-24. 담당: Claude Worker(D1). Spike 코드는 Codex 담당이지만, 순호 님의 2026-12-24 지시(Codex 한도 소진)로 Claude가 맡았다.

> 구간 2(코어, CLI)까지의 기록이다. MCP 서버는 다음 구간에서 이어 쓴다.

## 검증할 질문

웹의 지도 계산을 고치지 않고 그대로 가져다 써서, 화면 없이 같은 지도를 낼 수 있는가. MCP 도구로 쓸 만한가.

## 만든 것

| 파일 | 역할 |
|---|---|
| `core.mjs` | 책·장(지명, 역본)을 받아 지도 SVG, 지명 목록, 글 설명을 낸다. `web/data`와 `web/styles.css`만 읽는다 |
| `svg-dom.mjs` | `web/map.js`의 `renderScene`이 쓰는 만큼만 SVG 요소를 흉내 내고, 문자열로 내보낸다. 화면 밖 지형을 잘라 파일을 줄인다 |
| `theme.mjs` | `web/styles.css`에서 밝은/어두운 화면의 색을 읽어 CSS 변수를 실제 값으로 바꾼다 |
| `unsettled.json`, `build-unsettled.mjs` | 출처가 스스로 '위치를 모름'·'지명이 아님'으로 본 20곳의 목록과 만드는 스크립트 |
| `cli.mjs` | `render`, `places`, `describe` 세 명령 |
| `verify/lab.unit.mjs`, `verify/xml.mjs` | 검사와 작은 XML 해석기 |
| `verify/shots.mjs` | CLI로 SVG를 만들고 Chrome으로 PNG를 찍어 `shots/`에 남긴다 |

## 쓰는 법 — CLI

```bash
node spikes/21-core-cli-mcp/cli.mjs render Josh.10 -o josh10.svg
node spikes/21-core-cli-mcp/cli.mjs render Acts.27 --theme dark --size 1280x720 -o acts27.svg
node spikes/21-core-cli-mcp/cli.mjs render Judg.13 --place a08174b -o judg13.svg     # --place 소라 도 된다
node spikes/21-core-cli-mcp/cli.mjs places 여호수아 10장
node spikes/21-core-cli-mcp/cli.mjs describe Josh.10
```

SVG나 글은 표준 출력으로, 안내는 표준 오류로 나간다. 잘못 적으면 고치는 방법을 말하고 종료 코드 2로 끝난다.

## 판단과 근거

- **지도는 웹의 `renderScene`이 그린다.** 요소 흉내(`document.createElementNS`)를 잠깐 빌려주는 방식이라 `web/`을 고치지 않았고, 계산도 복사하지 않았다.
- **`app.js`에만 있는 계산은 다시 썼다.** 시대 색인(`boot`), `eraOf`, `scene`, `fitFocus`다. 검사가 `app.js`의 실제 글자를 떼어 내어 돌리고 결과를 맞춰 본다(모든 장 × 세 역본). 웹이 바뀌면 검사가 실패해서 알려 준다.
- **위치를 모르는 곳은 그리지 않는다.** `places.json`의 좌표는 '좌표가 있는 후보' 가운데서 고른 것이라, 에덴처럼 출처의 가장 유력한 답이 '위치를 모름'(신뢰도 447/1000)인 곳에도 덜 유력한 후보(바벨론, 131)의 좌표가 들어 있다. 기준값을 새로 만들지 않고 출처의 분류(`class: special`)만 따랐다. 웹은 지금 이 20곳에도 점을 찍는다(아래 '웹에서 찾은 문제').
- **창세기 1–11장은 웹처럼 점을 찍되** "위치를 확정하기 어려운 지명이 있습니다"를 그림에 적고, 글 설명에서 방향과 거리를 말하지 않는다. 판정은 `eras.json`의 `primeval`을 따른다.
- **지형 자료(동경 8–50°, 북위 24–43°) 밖은 비운다.** 웹처럼 두면 땅도 바다색이 되고 자료의 끝이 해안선처럼 보인다. 파일은 설명 없이 돌아다니므로 점선으로 자료의 끝을 표시했다.
- **출처는 그림 아래의 줄과 `<metadata>`에 함께 넣는다.** 그림만 잘라 써도 CC BY 표시가 남게 하려는 것이다.
- **거리는 대표 좌표 사이의 직선거리를 어림한 값이다**(100km 미만은 1km, 그 이상은 10km 단위). 방향은 여덟 방위로, 지도에서 보이는 방향과 같다. 실제 이동 경로나 시간은 말하지 않는다.

## 웹에서 찾은 문제 (고치지 않았음)

1. **출처가 '위치를 모름'·'지명이 아님'으로 본 20곳에 점이 찍힌다.** 개역한글에서 39장이다. 에덴(창 2–4, 겔 28 등)이 바벨론 자리에 나온다.
2. **지명이 아닌 낱말이 지명으로 연결되어 있다.** 욥 2·11·20·42장의 사람 이름 '소발'(원문은 '나아마 사람'), 사사기 8장 '돌아오다가', 예레미야 49장 '달릴지어다', 사무엘상 10장 '암나귀들의' 등이다.
3. **첫 화면에 점이 하나도 없는 장이 있다.** 욥 2·11·20·22·28·42장, 이사야 18장. 하나뿐인 지명이 지형 자료에서 너무 멀어 이동 한계(`clampView`)에 걸린다.

## 검사

`node spikes/11-reading-context/verify/run.mjs --unit` 통과. 이 실험의 검사는 135건이다.
