// Frame-time profile of one click pattern under the gate's browser: rAF gaps after the click,
// long tasks, and the cost of a screenshot at given offsets. Read-only.
//   node /Users/billyribeiro/clones/animation-catalog-work/catalog-curate/prof.mjs <id>
import { BROWSER_ARGS, listPatterns, load, launchChromium, sleep, startServer } from '/Users/billyribeiro/clones/animation-catalog/tools/lib.mjs';

const id = process.argv[2];
const pattern = { dir: process.argv[3] ?? listPatterns(id).find((row) => row.id === id).dir, target: '.roller-go' };
const { chromium } = await load('playwright');
const server = await startServer();
const browser = await launchChromium(chromium, { args: BROWSER_ARGS });
try {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, serviceWorkers: 'block' });
  const page = await context.newPage();
  page.on('pageerror', (error) => console.log(`[pageerror] ${String(error.message).slice(0, 300)}`));
  await page.route('**/vendor/gsap/gsap-core.js', async (route) => {
    const response = await route.fetch();
    await route.fulfill({ response, body: `${await response.text()}\ngsap.ticker.lagSmoothing(0);\n` });
  });
  await page.goto(`${server.origin}/${pattern.dir}/`, { waitUntil: 'load', timeout: 45_000 });
  await page.evaluate(() => document.fonts.ready);
  await sleep(700);
  await page.evaluate(() => {
    window.__gaps = [];
    window.__long = [];
    let last = performance.now();
    const loop = (now) => { window.__gaps.push(+(now - last).toFixed(1)); last = now; if (window.__gaps.length < 400) requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
    new PerformanceObserver((list) => { for (const entry of list.getEntries()) window.__long.push(+entry.duration.toFixed(0)); }).observe({ type: 'longtask' });
  });
  const t0 = performance.now();
  await page.locator(pattern.target).first().click({ timeout: 8000 });
  const clicked = performance.now();
  for (const offset of [700, 1400]) {
    const wait = clicked + offset - performance.now();
    if (wait > 0) await sleep(wait);
    const a = performance.now();
    await page.screenshot({ type: 'png' });
    const b = performance.now();
    await page.screenshot({ type: 'jpeg', quality: 60 });
    const c = performance.now();
    console.log(`capture planned at ${offset}: png ${(b - a).toFixed(0)} ms, jpeg ${(c - b).toFixed(0)} ms, finished at ${(c - clicked).toFixed(0)} ms after the click`);
  }
  await sleep(1200);
  const gaps = await page.evaluate(() => window.__gaps);
  const long = await page.evaluate(() => window.__long);
  const sorted = [...gaps].sort((a, b) => a - b);
  const at = (q) => sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))];
  console.log(`rAF gaps over ${gaps.length} frames: median ${at(0.5)} ms, p90 ${at(0.9)} ms, p99 ${at(0.99)} ms, max ${sorted[sorted.length - 1]} ms`);
  console.log(`long tasks: ${long.length ? long.join(', ') + ' ms' : 'none'}`);
  console.log(`first 30 gaps: ${gaps.slice(0, 30).join(' ')}`);
} finally {
  await browser.close();
  await server.close();
}
