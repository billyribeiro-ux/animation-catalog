// Contended reproduction: N parallel card-iframe probes of text.neon-flicker, each faithful to
// the original cardsmoke run (same-origin probe page, lagSmoothing(0) appended to gsap-core,
// screenshots at the probe cadence, dpr 2), to recreate the CPU contention that produced
// "tl.render is not a function". Usage: node stress.mjs [origin] [workers] [rounds]
import { BROWSER_ARGS, launchChromium, load, sleep } from '/Users/billyribeiro/clones/animation-catalog/tools/lib.mjs';

const origin = process.argv[2] || 'http://127.0.0.1:4174';
const workers = Number(process.argv[3] || 8);
const rounds = Number(process.argv[4] || 3);
const dir = 'patterns/text/neon-flicker/';
const probeUrl = `${origin}/__cardprobe-nf-stress.html`;
const probePage = `<!doctype html><html><head><style>html,body{margin:0;background:#808080;overflow:hidden}iframe{display:block;border:0;width:358px;height:201px}</style></head><body><iframe id="f" name="pf" title="pattern"></iframe></body></html>`;

const { PNG } = await load('pngjs');

const VULN = 'keyframes && time <= 0 && tl.render(_bigNum, true, true)';
const DIAG = [
  'keyframes && time <= 0 && (typeof tl.render === "function"',
  '  ? tl.render(_bigNum, true, true)',
  '  : console.warn("TL-DIAG tl=" + tl + " typeof=" + typeof tl + " kfArr=" + Array.isArray(keyframes) + " kfLen=" + (keyframes && keyframes.length) + " kf0=" + JSON.stringify(keyframes && keyframes[0]) + " stagger=" + tween.vars.stagger + " dur=" + tween._dur + " targets=" + (tween._targets || []).length + " start=" + tween._start + " delay=" + tween._delay))',
].join('\n');
const withDiag = process.argv[5] === 'diag';

const { chromium } = await load('playwright');
const browser = await launchChromium(chromium, { args: BROWSER_ARGS });

let pageErrors = [];
let shots = 0;

const worker = async (index) => {
  for (let round = 0; round < rounds; round++) {
    const context = await browser.newContext({
      viewport: { width: 358, height: 201 },
      deviceScaleFactor: 2,
      serviceWorkers: 'block',
    });
    const page = await context.newPage();
    page.on('pageerror', (error) => {
      pageErrors.push({ worker: index, round, message: error.message, stack: error.stack });
    });
    page.on('console', (msg) => {
      if (msg.type() === 'error') pageErrors.push({ worker: index, round, message: 'console.error: ' + msg.text() });
      if (msg.text().startsWith('TL-DIAG')) pageErrors.push({ worker: index, round, message: msg.text() });
    });
    await page.route('**/vendor/gsap/gsap-core.js', async (route) => {
      const response = await route.fetch();
      let body = await response.text();
      if (withDiag) body = body.replace(VULN, DIAG);
      await route.fulfill({ response, body: `${body}\ngsap.ticker.lagSmoothing(0);\n` });
    });
    await page.route(probeUrl, (route) => route.fulfill({ status: 200, contentType: 'text/html', body: probePage }));
    await page.goto(probeUrl);
    const frame = page.frame({ name: 'pf' });
    const navigated = page.waitForEvent('framenavigated', (item) => item === frame, { timeout: 45_000 });
    await page.evaluate((url) => {
      document.getElementById('f').src = url;
    }, `${origin}/${dir}`);
    await navigated;
    await frame.waitForLoadState('load', { timeout: 45_000 });
    await frame.evaluate(() => document.fonts.ready).catch(() => {});
    // probe cadence: first ~250ms, then step 600 and 1200 with screenshots like the original
    await sleep(250);
    await page.screenshot({ type: 'png' }).then(() => shots++);
    await sleep(600);
    await page.screenshot({ type: 'png' }).then(() => shots++);
    await sleep(600);
    await page.screenshot({ type: 'png' }).then(() => shots++);
    await sleep(1200);
    await context.close();
  }
};

await Promise.all(Array.from({ length: workers }, (_, i) => worker(i)));
console.log(`workers=${workers} rounds=${rounds} screenshots=${shots} pageErrors=${pageErrors.length}`);
for (const e of pageErrors.slice(0, 10)) {
  console.log(`[worker ${e.worker} round ${e.round}] ${e.message}`);
  if (e.stack) console.log(e.stack);
}
await browser.close();
