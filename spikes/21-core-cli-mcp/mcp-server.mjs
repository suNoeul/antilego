#!/usr/bin/env node
// Antilego MCP 서버 — AI 에이전트가 성경 한 장의 지명 지도를 요청할 수 있게 한다.
// 표준 입출력(stdio)으로 JSON-RPC 2.0 메시지를 한 줄에 하나씩 주고받는다. Node 내장 기능만 쓴다.
//   node mcp-server.mjs [--save-dir <폴더>]
//
// 규격이 2026-07-28 판에서 크게 바뀌어 두 방식을 모두 받는다(규격이 허락하는 'dual-era').
//   새 규격  요청마다 params._meta 에 규격의 판을 적는다. initialize 가 없고 server/discover 가 있다.
//            https://modelcontextprotocol.io/specification/2026-07-28/basic/versioning
//   옛 규격  initialize 로 판을 먼저 정한다(2025-11-25 이전).
// 표준 출력에는 MCP 메시지만 쓴다. 사람이 볼 내용은 표준 오류로 보낸다.
import { readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { createCore, InputError, DEFAULT_SIZE, SIZE_LIMIT, THEMES } from './core.mjs';

const MODERN = ['2026-07-28'], LEGACY = ['2025-11-25', '2025-06-18'];
const SERVER = { name: 'antilego', title: 'Antilego 성경 지명 지도', version: '0.1.0' };
const META = 'io.modelcontextprotocol/';
const DAY = 86400000;                    // 도구 목록은 서버를 새로 띄울 때만 바뀐다
// 그림을 답에 그대로 실을 때의 글자 수. 넘으면 해안선의 잔굴곡을 줄인다. 점과 이름은 줄이지 않는다.
const INLINE_CHARS = 24000;

const core = createCore();

// --- 도구 -------------------------------------------------------------------

const passage = { type: 'string', description: '책과 장. 예: Josh.10, 여호수아 10장, Joshua 10. 한 번에 한 장만 받습니다.' };
const version = { type: 'string', enum: ['krv', 'kjv', 'bsb'], default: 'krv', description: '본문 역본: krv 개역한글, kjv King James, bsb Berean Standard. 역본에 따라 지명이 나오는 절이 조금 다릅니다.' };
const place = what => ({ type: 'string', description: `${what} 이 장에 나오는 지명의 ID(list_places 의 id) 또는 이름(소라, Zorah).` });
const input = properties => ({ type: 'object', properties: { passage, ...properties }, required: ['passage'], additionalProperties: false });

function tools(saveDir) {
  const reads = { readOnlyHint: true, openWorldHint: false };
  return [{
    name: 'render_passage_map',
    title: '성경 한 장의 지명 지도 그리기',
    description: 'Draw a stylised SVG map of the places named in one Bible chapter. 성경 한 장에 나오는 지명을 양식화된 SVG 지도로 그립니다. '
      + (saveDir ? '그림을 파일로 저장하고 그 자리를 돌려줍니다. ' : '두 번째 글이 SVG 파일의 내용입니다. 고치지 말고 그대로 저장해 쓰세요. ')
      + '점은 지명의 대표 좌표이고, 이동 경로는 그리지 않습니다. 그림 아래의 출처 줄은 라이선스 조건(CC BY 4.0)이므로 지우지 마세요.',
    inputSchema: input({
      place: place('강조할 지명.'),
      version,
      theme: { type: 'string', enum: THEMES, default: 'light', description: '밝은 배경 또는 어두운 배경.' },
      width: { type: 'integer', minimum: SIZE_LIMIT.width[0], maximum: SIZE_LIMIT.width[1], default: DEFAULT_SIZE.width,
        description: '그림의 폭(px). 글자 크기는 11–13px 로 고정이라, 슬라이드에 크게 쓸 그림은 640×360 처럼 작게 만들어 늘리는 편이 잘 읽힙니다. 크게 만들면 좁은 곳에 몰린 이름이 더 많이 나옵니다.' },
      height: { type: 'integer', minimum: SIZE_LIMIT.height[0], maximum: SIZE_LIMIT.height[1], default: DEFAULT_SIZE.height, description: '그림의 높이(px).' },
      regions: { type: 'boolean', default: false, description: '그 시대 나라·지역의 대략적인 영역을 함께 그립니다. 국경이 아닙니다.' },
    }),
    annotations: saveDir ? { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false } : reads,
    run({ passage, ...options }) {
      const map = core.render(passage, { ...options, ...(saveDir ? {} : { maxChars: INLINE_CHARS }) });
      const total = core.listPlaces(map.passage, { version: map.version }).places.length, drawn = map.places.length;
      const about = [`${map.title} 지도 (${map.version_name}, ${map.theme}, ${map.width}×${map.height})`,
        `${drawn === total ? `이 장의 지명 ${total}곳을 모두 그렸습니다` : `이 장의 지명 ${total}곳 가운데 ${drawn}곳을 그렸습니다`}: ${map.places.map(p => p.ko).join(', ')}`, ...map.notes,
        '출처는 그림 아래의 줄과 <metadata> 에 들어 있습니다. 그림의 일부만 쓸 때도 출처를 함께 적어 주세요.'];
      if (!saveDir) return [{ type: 'text', text: about.join('\n') }, { type: 'text', text: map.svg }];
      const file = save(saveDir, [map.passage, map.version, map.place, map.theme, `${map.width}x${map.height}`, options.regions && 'regions'].filter(Boolean).join('-'), map.svg);
      return [{ type: 'text', text: [...about, `저장한 파일: ${file}`].join('\n') },
        { type: 'resource_link', uri: pathToFileURL(file).href, name: file.split(/[\\/]/).at(-1), title: `${map.title} 지도`, mimeType: 'image/svg+xml' }];
    },
  }, {
    name: 'list_places',
    title: '성경 한 장의 지명 목록',
    description: 'List the places named in one Bible chapter with Korean and English names, coordinates and verses. 성경 한 장에 나오는 지명의 ID, 한글과 영문 이름, 대표 좌표, 나오는 절을 돌려줍니다.',
    inputSchema: input({ version }),
    outputSchema: {
      type: 'object',
      properties: {
        passage: { type: 'string' }, title: { type: 'string' }, version: { type: 'string' }, version_name: { type: 'string' },
        places: { type: 'array', items: { type: 'object', properties: {
          id: { type: 'string', description: 'OpenBible.info 의 장소 ID' }, ko: { type: 'string' }, en: { type: 'string' },
          lat: { type: ['number', 'null'], description: '대표 좌표의 위도' }, lon: { type: ['number', 'null'], description: '대표 좌표의 경도' },
          count: { type: 'integer', description: '이 장에 나오는 횟수' }, verses: { type: 'array', items: { type: 'integer' }, description: '나오는 절' },
          unsettled: { type: 'string', description: '출처가 위치를 모르거나 지명이 아닐 수 있다고 본 까닭. 이때 좌표는 null 이고 지도에 그리지 않습니다.' },
        }, required: ['id', 'ko', 'en', 'lat', 'lon', 'count', 'verses'] } },
        notes: { type: 'array', items: { type: 'string' }, description: '좌표를 쓸 때 조심할 점. 답에 함께 밝혀 주세요.' },
        attribution: { type: 'array', items: { type: 'string' }, description: '좌표와 이름을 옮겨 쓸 때 함께 적을 출처' },
      },
      required: ['passage', 'title', 'version', 'version_name', 'places', 'notes', 'attribution'],
    },
    annotations: reads,
    run({ passage, ...options }) { return { structured: core.listPlaces(passage, options) }; },
  }, {
    name: 'describe_scene',
    title: '성경 한 장의 지명 배치를 글로 설명',
    description: 'Describe in Korean where the places of one Bible chapter lie: bearing and straight-line distance between representative points. 성경 한 장의 지명이 어디에 있고 서로 어느 방향으로 직선거리가 얼마인지 글로 알려 줍니다. '
      + '실제 이동 경로나 걸린 시간은 알 수 없으므로 이 거리로 추정하지 마세요.',
    inputSchema: input({ place: place('거리를 재는 기준. 없으면 이 장에 가장 많이 나오는 지명입니다.'), version }),
    annotations: reads,
    run({ passage, ...options }) { return [{ type: 'text', text: core.describe(passage, options).text }]; },
  }];
}
const INSTRUCTIONS = `성경 한 장에 나오는 지명을 지도(SVG), 목록, 글로 알려 줍니다. 저장소에 있는 자료만 읽고 네트워크에 접속하지 않습니다.
- 좌표는 출처(OpenBible.info)의 대표점입니다. 위치가 확정되지 않은 곳이 있으므로 단정하지 마세요.
- 방향과 거리는 대표점 사이의 직선입니다. 실제 이동 경로, 걸린 시간, 사건의 정확한 자리는 이 자료로 말할 수 없습니다.
- 결과를 옮겨 쓸 때는 출처 표기를 남겨 주세요(CC BY 4.0).`;

// 파일 이름은 확인을 거친 값(책 ID, 장, 지명 ID …)으로만 만든다. 내용이 다른 파일이 이미 있으면 덮어쓰지 않고 번호를 붙인다.
function save(dir, name, svg) {
  for (let i = 1; ; i++) {
    const file = join(dir, `${name}${i > 1 ? `-${i}` : ''}.svg`);
    try { writeFileSync(file, svg, { flag: 'wx' }); return file; }
    catch (e) { if (e.code !== 'EEXIST') throw new InputError(`저장하지 못했습니다: ${e.message}`); }
    if (readFileSync(file, 'utf8') === svg) return file;
  }
}

// --- 규격 -------------------------------------------------------------------

class RpcError extends Error {
  constructor(code, message, data) { super(message); Object.assign(this, { code, data }); }
}
const isObject = v => v !== null && typeof v === 'object' && !Array.isArray(v);

// 인자의 이름과 종류만 본다. 값의 범위는 코어가 확인하고 고치는 방법까지 말한다.
function checkArguments({ properties, required }, args) {
  const known = Object.keys(properties);
  for (const [key, value] of Object.entries(args)) {
    if (!known.includes(key)) throw new InputError(`모르는 인자입니다: ${key}. 쓸 수 있는 인자: ${known.join(', ')}`);
    const { type } = properties[key];
    if (type === 'integer' ? !Number.isInteger(value) : typeof value !== type) throw new InputError(`${key} 의 값은 ${type} 이어야 합니다: ${JSON.stringify(value)}`);
  }
  for (const key of required) if (!(key in args)) throw new InputError(`필요한 인자가 없습니다: ${key}`);
}

function createServer(saveDir) {
  const list = tools(saveDir), capabilities = { tools: {} };
  let session = null;                    // initialize 로 정한 옛 규격의 판

  const methods = {
    'tools/list'({ cursor }) {
      if (cursor !== undefined) throw new RpcError(-32602, 'Invalid cursor');       // 한 쪽뿐이라 cursor 를 낸 적이 없다
      return { tools: list.map(({ run, ...tool }) => tool) };
    },
    'tools/call'({ name, arguments: given = {} }) {
      const tool = list.find(t => t.name === name);
      if (!tool) throw new RpcError(-32602, `Unknown tool: ${name}`);
      if (!isObject(given)) throw new RpcError(-32602, 'Invalid arguments: object expected');
      const args = Object.fromEntries(Object.entries(given).filter(([, v]) => v !== null));   // 빈 인자를 null 로 채우는 클라이언트가 있다
      try {
        checkArguments(tool.inputSchema, args);
        const out = tool.run(args);
        return out.structured ? { content: [{ type: 'text', text: JSON.stringify(out.structured) }], structuredContent: out.structured } : { content: out };
      } catch (e) {
        if (!(e instanceof InputError)) throw e;
        return { content: [{ type: 'text', text: e.message }], isError: true };      // 모델이 읽고 고쳐서 다시 부를 수 있는 오류
      }
    },
  };

  function answer(method, params) {
    const meta = isObject(params._meta) ? params._meta : {}, claimed = meta[META + 'protocolVersion'];
    if (method === 'initialize' && claimed === undefined) {
      session = LEGACY.includes(params.protocolVersion) ? params.protocolVersion : LEGACY[0];
      return { protocolVersion: session, capabilities, serverInfo: SERVER, instructions: INSTRUCTIONS };
    }
    if (method === 'ping' && claimed === undefined) return {};
    const run = Object.hasOwn(methods, method) ? methods[method] : null;
    if (claimed === undefined && session) {
      if (!run) throw new RpcError(-32601, `Method not found: ${method}`);
      return run(params);
    }
    // 새 규격: 요청마다 판과 클라이언트의 능력을 적어야 한다.
    if (typeof claimed !== 'string' || !isObject(meta[META + 'clientCapabilities']))
      throw new RpcError(-32602, `Missing _meta "${META}protocolVersion" and "${META}clientCapabilities" (${MODERN.join(', ')}). Clients of ${LEGACY.join(' or ')} must send "initialize" first.`);
    if (!MODERN.includes(claimed)) throw new RpcError(-32022, 'Unsupported protocol version', { supported: MODERN, requested: claimed });
    const cached = { ttlMs: DAY, cacheScope: 'public' };
    const result = method === 'server/discover' ? { supportedVersions: MODERN, capabilities, instructions: INSTRUCTIONS, ...cached }
      : run ? { ...run(params), ...(method === 'tools/list' ? cached : {}) } : null;
    if (!result) throw new RpcError(-32601, `Method not found: ${method}`);
    return { resultType: 'complete', ...result, _meta: { [META + 'serverInfo']: SERVER } };
  }

  // 한 줄을 받아 답할 메시지를 돌려준다. 답하지 않을 것(알림, 클라이언트가 보낸 응답)이면 null.
  return line => {
    let message, id;
    const failed = (code, text, data) => ({ jsonrpc: '2.0', ...(id === undefined ? {} : { id }), error: { code, message: text, ...(data ? { data } : {}) } });
    try { message = JSON.parse(line); } catch { return failed(-32700, 'Parse error'); }
    if (isObject(message) && (typeof message.id === 'string' || typeof message.id === 'number')) id = message.id;
    if (!isObject(message) || message.jsonrpc !== '2.0') return failed(-32600, 'Invalid Request: one JSON-RPC 2.0 message per line');
    if (typeof message.method !== 'string') return 'result' in message || 'error' in message ? null : failed(-32600, 'Invalid Request: method is missing');
    if (!('id' in message)) return null;
    if (id === undefined) return failed(-32600, 'Invalid Request: id must be a string or a number');
    const params = message.params ?? {};
    if (!isObject(params)) return failed(-32602, 'Invalid params: object expected');
    try { return { jsonrpc: '2.0', id, result: answer(message.method, params) }; }
    catch (e) {
      if (e instanceof RpcError) return failed(e.code, e.message, e.data);
      console.error(e);                                // 자세한 내용은 표준 오류에만 남긴다
      return failed(-32603, 'Internal error');
    }
  };
}

// --- 표준 입출력 ------------------------------------------------------------

function saveFolder(argv) {
  const { values } = parseArgs({ args: argv, options: { 'save-dir': { type: 'string' } } });
  if (values['save-dir'] === undefined) return null;
  const dir = resolve(values['save-dir']);
  if (!statSync(dir, { throwIfNoEntry: false })?.isDirectory()) throw new Error(`--save-dir 폴더가 없습니다: ${dir}`);
  return dir;
}

let handle;
try { handle = createServer(saveFolder(process.argv.slice(2))); }
catch (e) { console.error(`${e.message}\n쓰는 법: node mcp-server.mjs [--save-dir <폴더>]`); process.exit(2); }

const receive = line => {
  if (!line.trim()) return;
  const reply = handle(line);
  // 줄 단위로 읽는 쪽이 U+2028 · U+2029 를 줄바꿈으로 볼 수 있어 풀어 쓴다.
  if (reply) process.stdout.write(JSON.stringify(reply).replace(/[\u2028\u2029]/g, c => '\\u' + c.charCodeAt(0).toString(16)) + '\n');
};
let rest = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', chunk => {
  const lines = (rest + chunk).split('\n');            // readline 은 U+2028 에서도 줄을 나누므로 쓰지 않는다
  rest = lines.pop();
  lines.forEach(receive);
});
process.stdin.on('end', () => receive(rest));          // 입력이 닫히면 남은 줄까지 답하고 저절로 끝난다
process.stdout.on('error', () => process.exit(0));     // 받는 쪽이 먼저 닫힘
