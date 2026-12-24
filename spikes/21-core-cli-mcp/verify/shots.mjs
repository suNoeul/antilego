// CLI 로 SVG 를 만들고 헤드리스 Chrome 으로 PNG 를 찍어 shots/ 에 남긴다. 전체 검사에는 들어가지 않는다.
//   node spikes/21-core-cli-mcp/verify/shots.mjs
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = new URL('../', import.meta.url), shots = fileURLToPath(new URL('shots/', here));
const chrome = [process.env.CHROME_BIN, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium'].find(p => p && existsSync(p));
if (!chrome) throw new Error('Chrome 실행 파일이 필요합니다. CHROME_BIN으로 지정할 수 있습니다.');

for (const [name, ...args] of [
  ['josh10-light', 'Josh.10'],
  ['acts27-dark', 'Acts.27', '--theme', 'dark'],
  ['judg13-zorah', 'Judg.13', '--place', 'a08174b'],
  ['gen12-regions', 'Gen.12', '--regions'],
  ['jonah1-beyond-terrain', 'Jonah.1'],
]) {
  const svg = join(shots, name + '.svg'), png = join(shots, name + '.png');
  const made = spawnSync(process.execPath, [fileURLToPath(new URL('cli.mjs', here)), 'render', ...args, '-o', svg], { encoding: 'utf8' });
  if (made.status !== 0) throw new Error(made.stderr);
  const profile = mkdtempSync(join(tmpdir(), 'antilego-shot-'));
  try {
    const shot = spawnSync(chrome, ['--headless=new', '--no-first-run', '--no-default-browser-check', '--disable-background-networking',
      '--hide-scrollbars', `--user-data-dir=${profile}`, '--window-size=640,480', '--force-device-scale-factor=2',
      `--screenshot=${png}`, pathToFileURL(svg).href], { encoding: 'utf8', timeout: 60000 });
    if (shot.status !== 0 || !existsSync(png)) throw new Error(shot.stderr || 'PNG 를 만들지 못했습니다');
  } finally { rmSync(profile, { recursive: true, force: true, maxRetries: 3, retryDelay: 200 }); }
  console.log(`${name}: node spikes/21-core-cli-mcp/cli.mjs render ${args.join(' ')}`);
}
