// Faithful single-pattern reproduction of the cardsmoke probe that recorded
// "tl.render is not a function" for text.neon-flicker: pattern in a same-origin iframe,
// gsap-core.js patched in-flight with "gsap.ticker.lagSmoothing(0);", probe cadence like the
// gate. Read-only against the live server. Usage: node repro-card.mjs [origin] [w] [h] [dpr]
//   optional 4th style flag: "nolag" to skip the lagSmoothing patch, "page" to load the
//   pattern directly as a top-level page instead of an iframe.
import { BROWSER_ARGS, launchChromium, load, sleep } from '/Users/billyribeiro/clones/animation-catalog/tools/lib.mjs';

const origin = process.argv[2] || 'http://127.0.0.1:4174';
const W = Number(process.argv[3] || 358);
const H = Number(process.argv[4] || 201);
const dpr = Number(process.argv[5] || 2);
const style = process.argv[6] || '';
const dir = 'patterns/text/neon-flicker/';
const patchGsap = style !== 'nolag';

const { chromium } = await load('playwright');
const browser = await launchChromium(chromium, { args: BROWSER_ARGS });
const context = await browser.newContext({
  viewport: { width: style === 'phone' ? 390 : W, height: style === 'phone' ? 844 : H },
  deviceScaleFactor: dpr,
  serviceWorkers: 'block',
});
const page = await context.newPage();
const errors = [];
page.on('pageerror', (error) => {
  errors.push(`pageerror: ${error.message}\n${error.stack}`);
});
page.on('console', (msg) => {
  if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
});
if (patchGsap) {
  await page.route('**/vendor/gsap/gsap-core.js', async (route) => {
    const response = await route.fetch();
    await route.fulfill({ response, body: `${await response.text()}\ngsap.ticker.lagSmoothing(0);\n` });
  });
}
let frame;
if (style === 'page') {
  await page.goto(origin + '/' + dir, { waitUntil: 'load' });
} else {
  const probeUrl = `${origin}/__cardprobe-neon-flicker.html`;
  const probePage = `<!doctype html><html><head><style>html,body{margin:0;background:#808080;overflow:hidden}iframe{display:block;border:0;width:${W}px;height:${H}px}</style></head><body><iframe id="f" name="pf" title="pattern"></iframe></body></html>`;
  await page.route(probeUrl, (route) => route.fulfill({ status: 200, contentType: 'text/html', body: probePage }));
  await page.goto(probeUrl);
  frame = page.frame({ name: 'pf' });
  const navigated = page.waitForEvent('framenavigated', (item) => item === frame, { timeout: 45_000 });
  await page.evaluate((url) => {
    document.getElementById('f').src = url;
  }, `${origin}/${dir}`);
  await navigated;
  await frame.waitForLoadState('load', { timeout: 45_000 });
  await frame.evaluate(() => document.fonts.ready);
}
// time interaction like the probe: first frame ~250ms after start, then +step, +2*step (settleMs 600)
await sleep(250);
await sleep(600);
await sleep(600);
await sleep(2000);
console.log(`style=${style || 'card-iframe'} ${W}x${H} dpr${dpr} lagSmoothing=${patchGsap}`);
if (errors.length) {
  console.log('FAIL');
  for (const e of errors) console.log(e);
} else {
  console.log('clean: no page errors, no console errors');
}
await browser.close();
