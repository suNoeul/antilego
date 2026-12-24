#!/usr/bin/env node
// Antilego CLI — 터미널에서 성경 한 장의 지명 지도를 뽑는다. Node 내장 기능만 쓴다.
import { writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { createCore, InputError } from './core.mjs';

const HELP = `성경 한 장의 지명 지도를 SVG로 냅니다. 저장소의 자료만 읽고 네트워크에 접속하지 않습니다.

  node cli.mjs render   <책.장> [--place <ID|이름>] [--theme light|dark] [--size 640x480] [--regions] [-o 파일.svg]
  node cli.mjs places   <책.장> [--json]
  node cli.mjs describe <책.장> [--place <ID|이름>]

  <책.장>     Josh.10 · 여호수아 10장 · 수 10 · Joshua 10
  --ver       역본 krv(개역한글, 기본) · kjv · bsb. 역본에 따라 지명과 절이 조금 다릅니다
  --place     강조할 지명(render) 또는 거리를 재는 기준(describe). ID는 places 로 볼 수 있습니다
  --regions   시대별 나라·지역의 대략적인 영역을 함께 그립니다
  -o          파일로 저장합니다. 없으면 표준 출력으로 냅니다
`;
const OPTIONS = {
  place: { type: 'string' }, ver: { type: 'string' }, theme: { type: 'string' }, size: { type: 'string' },
  regions: { type: 'boolean' }, json: { type: 'boolean' }, out: { type: 'string', short: 'o' }, help: { type: 'boolean', short: 'h' },
};
const ALLOWED = { render: ['place', 'ver', 'theme', 'size', 'regions', 'out'], places: ['ver', 'json'], describe: ['place', 'ver'] };

function main(argv) {
  let parsed;
  try { parsed = parseArgs({ args: argv, options: OPTIONS, allowPositionals: true }); }
  catch (e) { throw new InputError(`옵션을 읽지 못했습니다: ${e.message}`); }
  const { values, positionals: [command, ...words] } = parsed, passage = words.join(' ');
  if (values.help || !command) return HELP;
  if (!Object.hasOwn(ALLOWED, command)) throw new InputError(`없는 명령입니다: ${command}. render, places, describe 가운데 하나를 써 주세요.`);
  const extra = Object.keys(values).filter(k => !ALLOWED[command].includes(k));
  if (extra.length) throw new InputError(`${command} 에서 쓰지 않는 옵션입니다: ${extra.map(k => '--' + k).join(', ')}`);
  const core = createCore(), { place, ver: version } = values;

  if (command === 'describe') return core.describe(passage, { place, version }).text;
  if (command === 'places') {
    const list = core.listPlaces(passage, { version });
    if (values.json) return JSON.stringify(list, null, 2) + '\n';
    return [`${list.title} (${list.version_name}) — 지명 ${list.places.length}곳`,
      ...list.places.map(p => `${p.id}  ${p.ko} (${p.en})  ${p.unsettled ? `좌표 없음(출처의 표시: ${p.unsettled})` : `${p.lat.toFixed(4)}, ${p.lon.toFixed(4)}`}  ${p.verses.join(', ')}절`),
      ...(list.notes.length ? ['', ...list.notes] : []), '', '출처', ...list.attribution.map(a => '- ' + a), ''].join('\n');
  }

  const size = /^(\d+)[x×](\d+)$/i.exec(values.size ?? '640x480');
  if (!size) throw new InputError(`--size 는 640x480 처럼 폭x높이로 적어 주세요: ${values.size}`);
  if (values.out != null && !/\.svg$/i.test(values.out)) throw new InputError(`SVG만 낼 수 있습니다. 파일 이름을 .svg 로 끝내 주세요: ${values.out}`);
  const map = core.render(passage, { place, version, theme: values.theme, width: +size[1], height: +size[2], regions: values.regions });
  for (const n of map.notes) console.error('참고: ' + n);          // 그림에 다 담기지 않는 안내는 표준 오류로
  if (values.out == null) return map.svg;
  try { writeFileSync(values.out, map.svg); }
  catch (e) { console.error(`저장하지 못했습니다: ${e.message}`); process.exitCode = 1; return ''; }
  console.error(`저장: ${values.out} — ${map.title} (${map.version_name}), 지명 ${map.places.length}곳`);
  return '';
}

process.stdout.on('error', e => { if (e.code !== 'EPIPE') throw e; });      // `| head` 처럼 받는 쪽이 먼저 닫을 때
try { process.stdout.write(main(process.argv.slice(2))); }
catch (e) {
  if (!(e instanceof InputError)) throw e;
  console.error(`${e.message}\n쓰는 법: node cli.mjs --help`);
  process.exitCode = 2;
}
