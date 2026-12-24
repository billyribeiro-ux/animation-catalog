// Scratch probe 8: listen for canvas context lost/restored around a scroll stop.
const { chromium } = require('/Users/billyribeiro/clones/animation-catalog/tools/node_modules/playwright');

(async () => {
  const base = process.argv[2] || 'http://localhost:4174';
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await page.addInitScript(() => {
    window.__ctxEvents = [];
    window.__rafTicks = 0;
    const orig = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (...a) {
      const ctx = orig.apply(this, a);
      if (!this.__hooked && ctx) {
        this.__hooked = true;
        this.addEventListener('contextlost', (e) => window.__ctxEvents.push(['lost', performance.now() | 0]));
        this.addEventListener('contextrestored', (e) => window.__ctxEvents.push(['restored', performance.now() | 0]));
      }
      return ctx;
    };
    (function tick() { window.__rafTicks++; requestAnimationFrame(tick); })();
  });
  await page.goto(base + '/patterns/image/spot-varnish-gloss-rake/', { waitUntil: 'load', timeout: 45000 });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(1200);
  const max = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
  const t0 = await page.evaluate(() => { window.__rafTicks = 0; window.__ctxEvents.length = 0; return performance.now() | 0; });
  await page.evaluate((y) => window.scrollTo(0, y), Math.round(max * 0.5));
  await page.waitForTimeout(1500);
  const out = await page.evaluate(() => ({ events: window.__ctxEvents, rafTicks: window.__rafTicks, fill: document.querySelector('[data-fill]').style.transform, state: document.querySelector('[data-state]').textContent }));
  console.log('after 1.5s at stop p=0.5:', JSON.stringify(out));
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
