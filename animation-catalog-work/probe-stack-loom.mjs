// Reproduce the 358x201 page error in gl.loom-shuttle-weft-race and print the full stack.
import { startServer, load, launchChromium, BROWSER_ARGS, sleep } from '/Users/billyribeiro/clones/animation-catalog/tools/lib.mjs';

const server = await startServer({ port: 0 });
const origin = server.origin;
const url = process.argv[2] ?? `${origin}/patterns/gl/loom-shuttle-weft-race/`;
const W = Number(process.argv[3] ?? 358);
const H = Number(process.argv[4] ?? 201);

const { chromium } = await load('playwright');
const browser = await launchChromium(chromium, { args: BROWSER_ARGS });
const page = await browser.newPage({ viewport: { width: W, height: H } });
const seen = new Set();
page.on('pageerror', (err) => {
  const key = String(err.stack ?? err).split('\n').slice(0, 6).join('\n');
  if (seen.has(key)) return;
  seen.add(key);
  console.log('--- pageerror ---');
  console.log(String(err.stack ?? err).split('\n').slice(0, 14).join('\n'));
});
await page.goto(url, { waitUntil: 'load' });
await page.evaluate(() => document.fonts.ready);
await sleep(600);
const range = await page.evaluate(() => Math.max(0, document.scrollingElement.scrollHeight - innerHeight));
console.log(`viewport ${W}x${H}, scrollRange=${range}`);
for (const ratio of [0.02, 0.46, 0.98]) {
  await page.evaluate((top) => window.scrollTo(0, top), Math.round(range * ratio));
  await sleep(1400);
  const pr = await page.evaluate(() => document.querySelector('[data-readout]').textContent).catch(() => '?');
  console.log(`ratio ${ratio}: readout=${pr}, errors so far=${seen.size}`);
}
console.log(`done, ${seen.size} distinct error stacks`);
await browser.close();
await server.close();
process.exit(0);
