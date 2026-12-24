# Spike 21 — 화면 없는 코어, CLI, MCP 서버

2026-12-24. 담당: Claude Worker(D1). Spike 코드는 Codex 담당이지만, 순호 님의 2026-12-24 지시(Codex 한도 소진)로 Claude가 맡았다.

## 질문과 답

**웹의 지도 계산을 고치지 않고 그대로 가져다 써서, 화면 없이 같은 지도를 낼 수 있는가?** — 낼 수 있다.

- `web/`의 파일은 하나도 고치지 않았다. 지도는 웹의 `renderScene`이 그대로 그린다.
- 장면(지명, 좌표, 시대 자료)은 세 역본의 모든 장에서 웹의 `scene()`과 같다(13,457가지 대조).
- 실제 웹 화면과 같은 크기로 그려 화면을 찍어 비교하면, 일곱 장면에서 약 104만 픽셀 가운데 많아야 18픽셀이 다르다.
- 웹에서 가져올 수 없던 계산은 약 40줄이다. 다시 쓰고, 웹의 실제 코드와 맞춰 보는 검사를 붙였다.

**MCP 도구로 쓸 만한가?** — 쓸 만하다. 다만 그림은 파일로 저장하는 방식(`--save-dir`)을 권한다.

- 등록하지 않고 Claude(Haiku 5.5)에게 여섯 번 맡겨 보았다. 지도, 거리, 좌표가 모두 코어의 결과와 맞았다. "16:9 슬라이드에 넣을 거야"에는 640×360으로 그렸다. 한 번은 안내 문구를 잘못 읽어서 문구를 고쳤다.
- "여호수아 군대가 가는 데 얼마나 걸렸을까?"에는 이 자료로는 알 수 없다고 답했고, 에덴의 좌표를 묻자 출처가 위치를 모른다고 답했다.
- 넓은 지도(사도행전 27장)의 SVG를 대화에 그대로 실으면 약 1만 8천 토큰이 든다. 파일로 저장하면 1천 토큰이 안 든다.

## 써 보기

Node 24 이상이 필요하고(CI 24.22, 로컬 25.8에서 확인), 설치할 패키지는 없다. 웹 화면은 만들지 않았으므로 시연 주소 대신 명령을 적는다.

```bash
node spikes/21-core-cli-mcp/cli.mjs render Josh.10 -o josh10.svg
node spikes/21-core-cli-mcp/cli.mjs render Acts.27 --theme dark --size 1280x720 -o acts27.svg
node spikes/21-core-cli-mcp/cli.mjs render Judg.13 --place a08174b -o judg13.svg     # --place 소라 도 된다
node spikes/21-core-cli-mcp/cli.mjs places 여호수아 10장
node spikes/21-core-cli-mcp/cli.mjs describe Josh.10
```

SVG와 글은 표준 출력으로, 안내는 표준 오류로 나간다. 값을 잘못 적으면 고치는 방법을 말하고 종료 코드 2로 끝난다.
그린 그림은 `shots/`에 있다. 위의 세 장과 시대 영역(창 12장), 지형 자료 밖(욘 1장)이다.

## MCP 서버 등록

**등록하지 않았다.** 순호 님이 정한 뒤 아래를 실행하면 된다.

```bash
# 권장: 내 모든 프로젝트에서 쓰고, 그림은 폴더에 저장
mkdir -p ~/Pictures/antilego
claude mcp add antilego -s user -- node /Users/snow/Workspace/_PERSONAL/Antilego/spikes/21-core-cli-mcp/mcp-server.mjs --save-dir /Users/snow/Pictures/antilego

claude mcp get antilego              # 확인
claude mcp remove antilego -s user   # 해제
```

- `--save-dir`을 빼면 파일을 전혀 쓰지 않고, SVG를 답의 두 번째 글로 돌려준다.
- `--save-dir`을 주면 그 폴더에만 쓴다. 내용이 다른 파일이 이미 있으면 덮어쓰지 않고 번호를 붙인다.
- 더 조이려면 `node` 뒤에 `--permission --allow-fs-read=/Users/snow/Workspace/_PERSONAL/Antilego`를 붙인다. 저장소 밖의 파일을 읽지 못한다.
  저장까지 하려면 `--allow-fs-read=<저장 폴더> --allow-fs-write=<저장 폴더>`도 붙인다. 두 조합 모두 돌려 보았다.
- 다른 클라이언트는 설정 파일에 아래를 적는다. Claude Desktop은 `~/Library/Application Support/Claude/claude_desktop_config.json`이고, 고친 뒤 다시 켠다.

```json
{ "mcpServers": { "antilego": { "command": "node",
  "args": ["/Users/snow/Workspace/_PERSONAL/Antilego/spikes/21-core-cli-mcp/mcp-server.mjs", "--save-dir", "/Users/snow/Pictures/antilego"] } } }
```

등록하지 않고 한 번만 써 보려면 위 JSON을 파일로 두고 `claude --mcp-config <파일> --strict-mcp-config`로 연다.

| 도구 | 하는 일 |
|---|---|
| `render_passage_map` | 한 장의 지명 지도를 SVG로 그린다. 강조할 지명, 역본, 밝기, 크기, 시대 영역을 고를 수 있다 |
| `list_places` | 지명의 ID, 한글과 영문 이름, 대표 좌표, 나오는 절 |
| `describe_scene` | 지명이 어디에 있고 서로 어느 방향으로 직선거리가 얼마인지 글로 설명한다. 이동 경로와 걸린 시간은 말하지 않는다 |

## MCP 규격

2026-12-24에 공개 문서로 확인한 지금 판은 **2026-07-28**이다.

- 판과 호환: https://modelcontextprotocol.io/specification/2026-07-28/basic/versioning
- 표준 입출력: https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/stdio
- 도구: https://modelcontextprotocol.io/specification/2026-07-28/server/tools
- `server/discover`: https://modelcontextprotocol.io/specification/2026-07-28/server/discover

**지시서에 적힌 `initialize`는 이 판에서 없어졌다.** 새 판은 준비 과정 없이 요청마다 판을 적는다.
규격이 두 방식을 함께 받는 서버를 허락하므로 둘 다 만들었다. 새 판과, `initialize`를 쓰는 옛 판(2025-11-25, 2025-06-18)을 모두 받는다.

공식 자료로도 확인했다. 저장소 밖에서 돌렸고 저장소에는 넣지 않았다.

- 공식 클라이언트 `@modelcontextprotocol/sdk` 1.32.3(MIT)과 `@modelcontextprotocol/client` 2.6.0(Apache-2.0)으로 세 도구를 불렀다.
- 서버의 답 31가지를 세 판의 공식 JSON Schema로 검사했고 모두 맞았다.

## 웹에서 가져온 것과 가져오지 못한 것

| 웹 파일 | 그대로 쓴 것 |
|---|---|
| `web/map.js` | `renderScene`(지도 그리기 전체), `clampView`, `BASE_VIEW`, `GEO_BBOX` |
| `web/region-labels.js`, `web/nav.js`, `web/reading-context.js` | `regionLabels`, `isValidRef`, `placeVerses` |
| `web/styles.css` | 밝은 화면과 어두운 화면의 색, 글꼴, 선 굵기(값을 읽어 SVG에 적는다) |
| `web/data/` | 장별 지명, 좌표, 시대, 지형, 출처 |

| 가져오지 못한 것 | 까닭 | 대신 한 일 |
|---|---|---|
| `app.js`의 시대 색인(`boot` 안), `eraOf`, `scene`, `fitFocus` | `app.js`는 불러오는 순간 `location`과 `document`를 읽고, 함수들은 모듈 안의 `state`를 쓴다 | 인자를 받는 함수로 다시 썼다(`core.mjs`의 '다시 쓴 부분') |
| `app.js`의 `attrItems` | 위와 같음 | `attribution.json`의 `sources`를 바로 읽는다 |
| `renderScene`이 쓰는 DOM | 계산과 화면에 넣는 일이 한 함수에 있다 | SVG 요소를 흉내 내는 `svg-dom.mjs`를 그리는 동안만 빌려준다 |
| `terrain.js`의 `sceneBounds`, `placeLabels` | 지형 타일 지도용이라 이 실험의 범위 밖이다 | 쓰지 않았다 |

### 웹을 나누는 제안 (하지 않았다)

1. **장면 계산을 `web/scene.js`로 옮긴다.** 시대 색인, `eraOf`, `scene`, `fitFocus`의 시야 계산이다. 웹과 코어가 같은 파일을 쓰게 되어 다시 쓴 40줄과 대조 검사가 필요 없어진다. 효과가 가장 크다.
2. **`renderScene`을 둘로 나눈다.** 무엇을 어디에 그릴지 정하는 계산과, 그것을 화면에 넣는 일이다. 요소 흉내가 필요 없어지고, PNG나 앱 화면에도 같은 계산을 쓸 수 있다.
3. **`places.json`에 위치의 확실성을 싣는다.** 출처의 분류와 점수다. `unsettled.json`이 필요 없어지고, 웹도 같은 기준으로 점을 숨길 수 있다.

## 웹과 일부러 다르게 한 것

- **출처가 위치를 모른다고 본 곳은 그리지 않는다.** `places.json`의 좌표는 '좌표가 있는 후보' 가운데서 고른 것이다. 그래서 에덴처럼 가장 유력한 답이 '위치를 모름'(1000점에 447점)인 곳에도 덜 유력한 후보(바벨론, 131점)의 좌표가 들어 있다. 새 기준을 만들지 않고 출처의 분류를 따랐고, 918곳 가운데 20곳이 해당한다(`unsettled.json`). 목록과 설명에는 까닭과 함께 이름을 남긴다.
- **지형 자료(동경 8–50°, 북위 24–43°) 밖은 비운다.** 웹처럼 두면 자료 밖의 땅도 바다색이 된다. 파일은 설명 없이 돌아다니므로 자료의 끝을 점선으로 표시했다.
- **출처를 그림 아래의 줄과 `<metadata>`에 넣는다.** 그림만 옮겨 써도 CC BY 표시가 남는다.

창세기 1–11장은 웹처럼 점을 찍되, 위치를 확정하기 어려운 지명이 있다고 그림에 적고 방향과 거리는 말하지 않는다. 거리는 100km 미만이면 1km, 그 이상은 10km 단위로 어림한다.

## 웹에서 찾은 문제 (고치지 않았다)

1. **위치를 모르는 20곳에 점이 찍힌다.** 개역한글에서는 34장이다. 에덴이 바벨론 자리에 나온다.
2. **지명이 아닌 낱말이 지명으로 연결되어 있다.** 욥기의 사람 이름 '소발', 사사기 8장 '돌아오다가', 예레미야 49장 '달릴지어다' 등이다.
3. **첫 화면에 점이 하나도 없는 장이 있다.** 욥기 2·11·20·22·28·42장과 이사야 18장이다. 하나뿐인 지명이 지형 자료에서 너무 멀다. 코어는 빈 지도를 내지 않고 까닭을 말한다.

1번과 2번은 D2(`spikes/20-place-audit/`)의 후보 목록에도 있다. 전수 목록과 수정안은 그쪽을 따른다.

## 데이터와 라이브러리

- 라이브러리: 없음. Node 내장 기능만 쓴다.
- 새 데이터: `unsettled.json` 하나. OpenBible.info Bible Geocoding의 `ancient.jsonl`(판 `7eb18a5`, CC BY 4.0, https://www.openbible.info/geo/)에서 `build-unsettled.mjs`로 뽑았다. 원본의 SHA-256을 파일에 적어 두었다.
- 나머지는 이미 저장소에 있는 자료다. 네트워크에 접속하지 않는다.

## 검사

`node spikes/11-reading-context/verify/run.mjs` 전체 통과. 이 실험의 검사는 단위 236건, 브라우저 37건이다.

- 단위(`verify/lab.unit.mjs`): 웹의 실제 코드와 대조, 개역한글 809장의 SVG가 올바른 XML인지, 세 역본 모든 장의 글 설명, CLI, MCP 왕복(새 판과 옛 판).
- 브라우저(`verify/lab.browser.mjs`): 실제 웹 화면의 간단 지도와 점, 선, 이름, 색, 픽셀 비교.
- 검사가 잘못을 잡는지 보려고 코드를 일부러 15군데 틀리게 바꿔 보았고 14군데가 잡혔다. 남은 하나(시대가 정해지지 않은 장에서 배경 이름을 숨기는 조건)는 지금 자료로는 결과가 같아 구별되지 않는다.

**웹의 `scene()`이나 간단 지도를 바꾸면 이 검사가 실패해 배포가 멈춘다.** 코어가 웹과 조용히 달라지지 않게 하려는 것이다. 그때는 `core.mjs`의 '다시 쓴 부분'을 함께 고친다.

## 하지 않은 것

- PNG 출력: 의존성 없이는 만들 수 없다. `shots/`의 PNG는 Chrome으로 찍었다(`verify/shots.mjs`).
- 여러 장을 묶은 지도, 절 단위 지도: 한 번에 한 장만 받는다.
- 3D 지형 지도, ESV: 지시서에서 뺀 범위다.
- 실제 등록, 패키지 공개: 순호 님이 정할 일이다.

## 알려진 한계

- 글자 크기가 11–13px로 고정이라, 슬라이드에 크게 쓸 그림은 640×360처럼 작게 만들어 늘려야 읽힌다.
- 글꼴을 SVG에 넣지 않아 보는 컴퓨터의 글꼴로 나온다.
- 이름 자리가 모자라면 점만 찍고 안내에 적는다(개역한글 4,108개 가운데 92개. 절반 넘게 여호수아 15·19장에 몰려 있다).
- 모델이 도구의 답에 자기 지식을 덧붙이는 것은 막을 수 없다. 시험에서도 본문 해설을 한 문장 보탰다.
- Claude Desktop과 Windows에서는 시험하지 않았다. Claude Code는 도구가 돌려준 SVG를 그림으로 보여 주지 않으므로 파일을 열어 봐야 한다.

## 다음 단계 — 패키지로 만들 때 필요한 것

1. 웹을 나누는 제안 1번을 먼저 한다. 그래야 패키지가 `app.js`를 따라다니지 않는다.
2. `package.json`: `exports`(코어), `bin`(CLI와 MCP 서버), `engines`(Node 24 이상), `files`.
3. 자료 추리기: 지금은 `web/data`(22MB)를 바로 읽는다. 지도에는 본문 글자가 필요 없으므로 장별 지명과 절 번호만 담으면 훨씬 작아지고, 본문을 다시 배포하지 않아도 된다.
4. 라이선스: 저장소에 코드의 `LICENSE`가 없다. 자료의 출처 표기(`attribution.json`)도 함께 넣어야 한다.
5. PNG가 필요하면 SVG를 그림으로 바꾸는 라이브러리와 한글 글꼴을 고른다.

## 순호 님에게 요청하는 판정

1. **MCP 서버를 등록할지.** 권장은 위의 `--save-dir` 방식이다. 실제 발표 자료에 한 번 써 보면 로드맵 4단계를 판정할 수 있다.
2. **위치를 모르는 20곳을 웹에서도 뺄지.** 지금은 코어만 뺀다. D2의 결과와 함께 정하는 것이 좋다.
3. **창세기 1–11장의 점을 이대로 둘지.** 지금은 웹과 같이 찍고 주의를 적는다. "모호하면 보여주지 않는다"를 엄격히 따르면 빼는 쪽이다.
4. **`shots/`의 그림이 봐줄 만한지.** 로드맵 2단계의 기준이다. 출처 줄과 점선 표시도 함께 봐 주면 된다.
5. **패키지로 만들지, 공개할지.** 공개하려면 코드의 라이선스를 먼저 정해야 한다.

## 노션 반영 필요

- Decisions: "코어는 웹의 지도 계산을 불러 쓰고 복사하지 않는다. 웹과 달라지면 검사가 실패한다(Spike 21)."
- Decisions: "MCP 서버는 규격 2026-07-28과 옛 판을 함께 받고, 이동 경로와 시간은 말하지 않는다(Spike 21)."
- Decisions: 위 판정의 결과.
- Resources: 새 외부 자료 없음. OpenBible 항목에 "`identifications[].class`로 위치 불명을 구별할 수 있음"을 더한다.
