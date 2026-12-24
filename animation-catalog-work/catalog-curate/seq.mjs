// Captures a time sequence of one pattern after its interaction, driven the way the gate drives
// it, so a transition can be read frame by frame instead of from three stills. The frames are
// written at half size; the actual moment of each (ms after the interaction) is printed.
//   node /tmp/catalog-curate/seq.mjs <id> [count=10] [waitMs=0] [interaction=click|time]
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { BROWSER_ARGS, listPatterns, load, launchChromium, sleep, startServer } from '/Users/billyribeiro/clones/animation-catalog/tools/lib.mjs';

const [id, countArg, waitArg, interactionArg] = process.argv.slice(2);
const pattern = listPatterns(id).find((row) => row.id === id);
if (!pattern) throw new Error(`no pattern matches "${id}"`);
const count = Number(countArg ?? 10);
const waitMs = Number(waitArg ?? 0);
const interaction = interactionArg ?? pattern.interaction;
const out = path.join('/tmp/catalog-curate/seq', id);
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });
const { chromium } = await load('playwright');
const server = await startServer();
const browser = await launchChromium(chromium, { args: BROWSER_ARGS });
try {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, serviceWorkers: 'block' });
  const page = await context.newPage();
  page.on('console', (message) => { if (message.type() === 'error' || message.type() === 'warning') console.log(`[console ${message.type()}] ${message.text().slice(0, 300)}`); });
  page.on('pageerror', (error) => console.log(`[pageerror] ${String(error.message).slice(0, 300)}`));
  // --lag0: the gate's GSAP clock patch (real time), so the sequence runs at the gate's speed.
  if (process.argv.includes('--lag0')) {
    await page.route('**/vendor/gsap/gsap-core.js', async (route) => {
      const response = await route.fetch();
      await route.fulfill({ response, body: `${await response.text()}\ngsap.ticker.lagSmoothing(0);\n` });
    });
  }
  await page.goto(`${server.origin}/${pattern.dir}/`, { waitUntil: 'load', timeout: 45_000 });
  await page.evaluate(() => document.fonts.ready);
  await sleep(interaction === 'time' ? (pattern.firstMs ?? 250) : 700);
  const preArg = process.argv.find((arg) => arg.startsWith('--pre'));
  if (preArg) {
    // The gate's own run-up, piece by piece (--pre=route,shots,hit): half a second, stills until
    // the page stops changing, its first capture, a probe of what sits under the pointer.
    const pre = preArg.slice(6).split(',');
    if (pre.includes('route')) await page.route('**/vendor/gsap/gsap-core.js', async (route) => route.continue());
    if (pre.includes('shots')) {
      await sleep(500);
      for (let still = 0; still < 5; still++) {
        await sleep(260);
        await page.screenshot({ type: 'png' });
      }
      await page.screenshot({ type: 'jpeg', quality: 60 });
    }
    if (pre.includes('hit')) {
      const box = await page.locator(pattern.target).first().boundingBox();
      if (box) await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.tagName, { x: box.x + box.width / 2, y: box.y + box.height / 2 });
    }
  }
  let start;
  if (interaction === 'click') {
    await page.locator(pattern.target).first().click({ timeout: 8000 });
    start = performance.now();
  } else {
    start = performance.now();
  }
  const times = [];
  for (let index = 0; index < count; index++) {
    if (waitMs) {
      const due = start + index * waitMs;
      if (due > performance.now()) await sleep(due - performance.now());
    }
    const buffer = await page.screenshot({ type: 'jpeg', quality: 70 });
    times.push(Math.round(performance.now() - start));
    fs.writeFileSync(path.join(out, `${String(index).padStart(2, '0')}-${times[index]}ms.jpg`), buffer);
  }
  console.log(`${id}: ${count} frames at ${times.join(', ')} ms after the ${interaction}`);
  if (!process.argv.includes('--full')) for (const name of fs.readdirSync(out)) execFileSync('sips', ['-Z', '640', path.join(out, name)], { stdio: 'ignore' });
} finally {
  await browser.close();
  await server.close();
}
