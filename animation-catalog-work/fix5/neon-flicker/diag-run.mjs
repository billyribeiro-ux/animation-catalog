// Diagnostic reproduction: same faithful card-iframe probe, but gsap-core.js is patched
// in-flight (route-only, no file changes) to (a) log what `tl` is when the vulnerable line in
// _initTween would call tl.render without a function, (b) expose gsap on window, (c) keep the
// probe's lagSmoothing(0) patch. CPU throttling mimics the original probe's 10 parallel workers.
// Usage: node diag-run.mjs [origin] [rounds] [throttle]
import { BROWSER_ARGS, launchChromium, load, sleep } from '/Users/billyribeiro/clones/animation-catalog/tools/lib.mjs';

const origin = process.argv[2] || 'http://127.0.0.1:4174';
const rounds = Number(process.argv[3] || 8);
const throttle = Number(process.argv[4] || 6);
const dir = 'patterns/text/neon-flicker/';

const VULN = 'keyframes && time <= 0 && tl.render(_bigNum, true, true)';
const DIAG = [
  'keyframes && time <= 0 && (typeof tl.render === "function"',
  '  ? tl.render(_bigNum, true, true)',
  '  : console.warn("TL-DIAG tl=" + tl + " typeof=" + typeof tl + " kfArr=" + Array.isArray(keyframes) + " kfLen=" + (keyframes && keyframes.length) + " kf0=" + JSON.stringify(keyframes && keyframes[0]) + " stagger=" + tween.vars.stagger + " dur=" + tween._dur + " targets=" + (tween._targets || []).length + " start=" + tween._start + " delay=" + tween._delay))',
].join('\n');

const { chromium } = await load('playwright');
const browser = await launchChromium(chromium, { args: BROWSER_ARGS });

for (let round = 0; round < rounds; round++) {
  const context = await browser.newContext({
    viewport: { width: 358, height: 201 },
    deviceScaleFactor: 2,
    serviceWorkers: 'block',
  });
  const page = await context.newPage();
  const errors = [];
  const diags = [];
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}\n${error.stack}`));
  page.on('console', (msg) => {
    if (msg.text().startsWith('TL-DIAG')) diags.push(msg.text());
    if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
  });
  await page.route('**/vendor/gsap/gsap-core.js', async (route) => {
    const response = await route.fetch();
    let body = await response.text();
    if (!body.includes(DIAG)) body = body.replace(VULN, DIAG);
    body += '\ngsap.ticker.lagSmoothing(0);\nwindow.__gsap = gsap;\n';
    await route.fulfill({ response, body });
  });
  const probeUrl = `${origin}/__cardprobe-nf-diag.html`;
  const probePage = `<!doctype html><html><head><style>html,body{margin:0;background:#808080;overflow:hidden}iframe{display:block;border:0;width:358px;height:201px}</style></head><body><iframe id="f" name="pf" title="pattern"></iframe></body></html>`;
  await page.route(probeUrl, (route) => route.fulfill({ status: 200, contentType: 'text/html', body: probePage }));
  try {
    const session = await context.newCDPSession(page);
    await session.send('Emulation.setCPUThrottlingRate', { rate: throttle });
  } catch (e) {
    errors.push(`cdp: ${e}`);
  }
  await page.goto(probeUrl);
  const frame = page.frame({ name: 'pf' });
  const navigated = page.waitForEvent('framenavigated', (item) => item === frame, { timeout: 45_000 });
  await page.evaluate((url) => {
    document.getElementById('f').src = url;
  }, `${origin}/${dir}`);
  await navigated;
  await frame.waitForLoadState('load', { timeout: 45_000 });
  await frame.evaluate(() => document.fonts.ready);
  await sleep(250);
  await sleep(600);
  await sleep(600);
  await sleep(2000);
  const fired = await frame.evaluate(() => window.__gsap ? 'gsap-exposed' : 'no-gsap').catch(() => 'eval-failed');
  console.log(`round ${round + 1}: ${fired}; TL-DIAG count=${diags.length}; page errors=${errors.length}`);
  for (const d of diags.slice(0, 6)) console.log('  ' + d);
  for (const e of errors.slice(0, 4)) console.log(e);
  await context.close();
}
await browser.close();
