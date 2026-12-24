# Spike 21 — UI 없는 코어, CLI, MCP 서버

2026-12-24. 담당: Claude Worker(D1). Spike 코드는 Codex 담당이지만, 순호 님의 2026-12-24 지시(Codex 한도 소진)로 Claude가 맡았다.

> 구간 3(코어, CLI, MCP 서버)까지의 기록이다. 실제 웹 화면과의 대조는 다음 구간에서 이어 쓴다.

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
| `mcp-server.mjs` | MCP 서버. 도구 `render_passage_map`, `list_places`, `describe_scene` |
| `verify/lab.unit.mjs`, `verify/xml.mjs`, `verify/mcp-client.mjs` | 검사, 작은 XML 해석기, 검사용 MCP 클라이언트 |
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

## 쓰는 법 — MCP

**등록은 하지 않았다. 순호 님이 정한 뒤 아래 가운데 하나를 실행하면 된다.** Node 24 이상이 필요하고, 설치할 패키지는 없다.

```bash
# Claude Code — 내 모든 프로젝트에서 쓰기(-s user). 이 프로젝트에서만 쓰려면 -s local
claude mcp add antilego -s user -- node /Users/snow/Workspace/_PERSONAL/Antilego/spikes/21-core-cli-mcp/mcp-server.mjs

# 그림을 파일로 받고 싶을 때(설교 자료, 슬라이드). 폴더는 미리 만들어 둔다
claude mcp add antilego -s user -- node /Users/snow/Workspace/_PERSONAL/Antilego/spikes/21-core-cli-mcp/mcp-server.mjs --save-dir /Users/snow/Pictures/antilego

# 확인 / 해제
claude mcp get antilego
claude mcp remove antilego -s user
```

다른 클라이언트는 설정 파일의 `mcpServers`에 적는다. Claude Desktop은 `~/Library/Application Support/Claude/claude_desktop_config.json`이고, 고친 뒤 다시 켠다.

```json
{ "mcpServers": { "antilego": { "command": "node",
  "args": ["/Users/snow/Workspace/_PERSONAL/Antilego/spikes/21-core-cli-mcp/mcp-server.mjs"] } } }
```

등록하지 않고 한 번만 써 보려면 위 JSON을 아무 파일에나 두고 `claude --mcp-config <파일> --strict-mcp-config`로 연다.

- 기본 상태에서는 파일을 쓰지 않는다. SVG를 답의 두 번째 글로 돌려준다(2만 4천 자를 넘으면 해안선의 잔굴곡을 줄인다. 점과 이름은 줄이지 않는다).
- `--save-dir`을 주면 그 폴더에만 저장하고 파일의 자리를 돌려준다. SVG 전문이 대화에 들어가지 않아 토큰이 덜 든다. 내용이 다른 파일이 이미 있으면 덮어쓰지 않고 번호를 붙인다.

## MCP 규격

2026-12-24에 공개 문서로 확인했다. 지금 판은 **2026-07-28**이다.

- 판과 호환: https://modelcontextprotocol.io/specification/2026-07-28/basic/versioning
- 표준 입출력: https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/stdio
- 도구: https://modelcontextprotocol.io/specification/2026-07-28/server/tools
- `server/discover`: https://modelcontextprotocol.io/specification/2026-07-28/server/discover

**지시서의 `initialize`는 이 판에서 없어졌다.** 새 판은 준비 과정 없이 요청마다 `_meta`에 판을 적고, `server/discover`로 서버를 알아본다.
규격이 두 방식을 함께 받는 서버를 허락하므로 둘 다 구현했다. 새 판(2026-07-28)과 `initialize`를 쓰는 옛 판(2025-11-25, 2025-06-18)을 모두 받는다.

공식 자료로 확인한 것(저장소 밖에서 한 번 돌렸고, 저장소에는 넣지 않았다):

- 공식 SDK 클라이언트 `@modelcontextprotocol/sdk` 1.32.3(옛 규격)과 `@modelcontextprotocol/client` 2.6.0(두 규격)으로 연결해 세 도구를 불렀다.
- 서버의 답을 세 판의 공식 JSON Schema로 검사했고 모두 맞았다.

## 판단과 근거

- **지도는 웹의 `renderScene`이 그린다.** 요소 흉내(`document.createElementNS`)를 잠깐 빌려주는 방식이라 `web/`을 고치지 않았고, 계산도 복사하지 않았다.
- **`app.js`에만 있는 계산은 다시 썼다.** 시대 색인(`boot`), `eraOf`, `scene`, `fitFocus`다. 검사가 `app.js`의 실제 글자를 떼어 내어 돌리고 결과를 맞춰 본다(모든 장 × 세 역본). 웹이 바뀌면 검사가 실패해서 알려 준다.
- **위치를 모르는 곳은 그리지 않는다.** `places.json`의 좌표는 '좌표가 있는 후보' 가운데서 고른 것이라, 에덴처럼 출처의 가장 유력한 답이 '위치를 모름'(신뢰도 447/1000)인 곳에도 덜 유력한 후보(바벨론, 131)의 좌표가 들어 있다. 기준값을 새로 만들지 않고 출처의 분류(`class: special`)만 따랐다. 웹은 지금 이 20곳에도 점을 찍는다(아래 '웹에서 찾은 문제').
- **창세기 1–11장은 웹처럼 점을 찍되** "위치를 확정하기 어려운 지명이 있습니다"를 그림에 적고, 글 설명에서 방향과 거리를 말하지 않는다. 판정은 `eras.json`의 `primeval`을 따른다.
- **지형 자료(동경 8–50°, 북위 24–43°) 밖은 비운다.** 웹처럼 두면 땅도 바다색이 되고 자료의 끝이 해안선처럼 보인다. 파일은 설명 없이 돌아다니므로 점선으로 자료의 끝을 표시했다.
- **출처는 그림 아래의 줄과 `<metadata>`에 함께 넣는다.** 그림만 잘라 써도 CC BY 표시가 남게 하려는 것이다.
- **잘못된 인자는 도구의 답(`isError`)으로 돌려준다.** 모델이 읽고 고쳐서 다시 부를 수 있도록 쓸 수 있는 값을 함께 적는다. 규격 오류(JSON-RPC error)는 모양이 틀린 요청에만 쓴다.
- **`server/discover`의 판 목록에는 새 판만 적는다.** 여기 적힌 판은 `_meta`에 적어 바로 쓸 수 있어야 하기 때문이다. 공식 서버 SDK(2.6.0)도 이렇게 한다.
- **거리는 대표 좌표 사이의 직선거리를 어림한 값이다**(100km 미만은 1km, 그 이상은 10km 단위). 방향은 여덟 방위로, 지도에서 보이는 방향과 같다. 실제 이동 경로나 시간은 말하지 않는다.

## 웹에서 찾은 문제 (고치지 않았음)

1. **출처가 '위치를 모름'·'지명이 아님'으로 본 20곳에 점이 찍힌다.** 개역한글에서 39장이다. 에덴(창 2–4, 겔 28 등)이 바벨론 자리에 나온다.
2. **지명이 아닌 낱말이 지명으로 연결되어 있다.** 욥 2·11·20·42장의 사람 이름 '소발'(원문은 '나아마 사람'), 사사기 8장 '돌아오다가', 예레미야 49장 '달릴지어다', 사무엘상 10장 '암나귀들의' 등이다.
3. **첫 화면에 점이 하나도 없는 장이 있다.** 욥 2·11·20·22·28·42장, 이사야 18장. 하나뿐인 지명이 지형 자료에서 너무 멀어 이동 한계(`clampView`)에 걸린다.

## 검사

`node spikes/11-reading-context/verify/run.mjs --unit` 통과. 이 실험의 검사는 227건이다. 검사가 실제로 잘못을 잡는지 보려고 코드를 일부러 15군데 틀리게 바꿔 보았고 14군데가 잡혔다.
남은 하나(시대 불특정일 때 배경 이름을 숨기는 조건)는 지금 자료에서 결과가 같아 구별되지 않는다.
