// Run with node_modules/.bin/tsx tools/cottage.ts [--preview] [go:X,Z | sit | lamp | pond | left | right ...]
// A single bounded visit. No live phone credentials, remote network, or scheduled turns.
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { buildSync } from 'esbuild';
import { unzipSync } from 'three/addons/libs/fflate.module.js';
import { packages } from '../packages/phone/src/lib/cottagePins';
import { joinWorkshopPack } from '../packages/phone/src/lib/workshopPack';

async function key(payload: object) {
  const r = await fetch('http://127.0.0.1:3012/api/internal/elsewhere/key', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(5000),
  });
  if (!r.ok)
    throw Error(
      r.status === 409
        ? 'Cottage occupied or newer save — no changes made'
        : 'Key unavailable: ' + r.status,
    );
  return r.json();
}
async function run() {
  const commands = process.argv.slice(2);
  const preview = commands[0] === '--preview';
  if (preview) commands.shift();
  if (commands.length > 12) throw Error('Max 12 actions');
  const start = preview ? {} : await key({ op: 'read' });
  const [web, ...parts] = packages.map(([id, pin]) => {
    const bytes = readFileSync('/opt/bytelight/data/files/' + id + '.zip');
    if (createHash('sha256').update(bytes).digest('hex') !== pin)
      throw Error('Unverified game package');
    return unzipSync(bytes);
  });
  const pack = joinWorkshopPack(parts.map((p) => p['game.part']));
  const code = buildSync({
    entryPoints: ['tools/cottage-bridge.js'],
    write: false,
    bundle: true,
  }).outputFiles[0].text;
  const requireFromRoot = createRequire(join(process.cwd(), 'package.json'));
  const { chromium } = requireFromRoot(
    process.env.ELSEWHERE_PLAYWRIGHT || 'playwright',
  );
  const browser = await chromium.launch({
    args: ['--enable-unsafe-swiftshader'],
  });
  try {
    const page = await browser.newPage({
      viewport: { width: 360, height: 240 },
      timezoneId: 'America/Chicago',
    });
    await page.addInitScript((save: any) => {
      (window as any).initialSave = save;
    }, start.save ?? null);
    page.on('pageerror', console.error);
    await page.route('**/*', (route: any) => {
      const path = route.request().url();
      const url = 'https://cottage.invalid/';
      if (path === url)
        return route.fulfill({
          contentType: 'text/html',
          body: '<canvas id="c" width="360" height="240"></canvas><script src="stick.js"></script><script src="godot.js"></script><script>new Engine({canvas:c,canvasResizePolicy:0,persistentPaths:[],executable:"game",onPrint:s=>{if(s.includes("Cottage ready"))window.ready=true}}).startGame()</script>',
        });
      if (path === url + 'stick.js')
        return route.fulfill({ contentType: 'text/javascript', body: code });
      for (const [name, data, type] of [
        ['godot.js', web['web/godot.js'], 'text/javascript'],
        ['game.wasm', web['web/godot.wasm'], 'application/wasm'],
        ['game.pck', pack, 'application/octet-stream'],
      ] as const)
        if (path === url + name)
          return route.fulfill({ contentType: type, body: Buffer.from(data) });
      return route.abort();
    });
    await page.goto('https://cottage.invalid/');
    await page.waitForFunction('window.ready', null, { timeout: 90000 });
    const result = await page.evaluate(
      (commands: any) => (window as any).play(commands),
      commands,
    );
    console.log(result.trace, result.save.people[1]);
    const jpeg = await page.evaluate('window.eye()');
    if (!jpeg.startsWith('/9j/')) throw Error('Missing view');
    const file = join(mkdtempSync(join(tmpdir(), 'cottage-')), 'eye.jpg');
    writeFileSync(file, Buffer.from(jpeg, 'base64'), { mode: 0o600 });
    console.log(file);
    if (!preview && commands.length) {
      await key({
        op: 'visit',
        version: start.version,
        seq: start.seq,
        save: result.save,
      });
      console.log('Saved solo visit');
    }
  } finally {
    await browser.close();
  }
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
