// 검사용 MCP 클라이언트. 서버를 실제 프로세스로 띄우고 표준 입출력으로 한 줄씩 주고받는다.
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const SERVER = fileURLToPath(new URL('../mcp-server.mjs', import.meta.url));
export const MODERN = '2026-07-28';
export const modernMeta = (version = MODERN) => ({
  'io.modelcontextprotocol/protocolVersion': version,
  'io.modelcontextprotocol/clientCapabilities': {},
  'io.modelcontextprotocol/clientInfo': { name: 'antilego-check', version: '1.0.0' },
});

export function startServer({ args = [], flags = [] } = {}) {
  const child = spawn(process.execPath, [...flags, SERVER, ...args], { stdio: 'pipe' });
  const inbox = [], waiting = [];
  let buffer = '', stderr = '', nextId = 1;
  child.stdout.setEncoding('utf8');
  child.stdout.on('data', chunk => {
    const lines = (buffer + chunk).split('\n');
    buffer = lines.pop();
    for (const line of lines) (waiting.shift() || (l => inbox.push(l)))(line);
  });
  child.stderr.setEncoding('utf8').on('data', chunk => { stderr += chunk; });
  child.stdin.on('error', () => {});
  const exited = new Promise(done => child.on('close', code => done(code)));

  const limit = (promise, what) => {
    let timer;
    return Promise.race([promise, new Promise((_, fail) => { timer = setTimeout(() => { child.kill('SIGKILL'); fail(new Error(`${what}: 10초 안에 답이 없음. ${stderr}`)); }, 10000); })])
      .finally(() => clearTimeout(timer));
  };
  const write = raw => child.stdin.write(raw);
  // 서버가 다음에 쓴 한 줄. 표준 출력에 JSON 이 아닌 것이 섞이면 여기서 오류가 난다.
  const next = async (what = '다음 메시지') => JSON.parse(inbox.length ? inbox.shift() : await limit(new Promise(done => waiting.push(done)), what));
  const request = async (method, params = {}, id = nextId++) => {
    write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n');
    const reply = await next(method);
    if (reply.id !== id) throw new Error(`${method}: 다른 요청의 답 ${JSON.stringify(reply).slice(0, 200)}`);
    return reply;
  };
  return {
    write, next, request,
    modern: (method, params = {}, version) => request(method, { ...params, _meta: modernMeta(version) }),
    async close() {                        // 규격의 끝내는 방법: 입력을 닫고 스스로 끝나기를 기다린다
      child.stdin.end();
      const code = await limit(exited, '끝내기');
      return { code, stderr, rest: inbox.splice(0).map(l => JSON.parse(l)), partial: buffer };
    },
  };
}
