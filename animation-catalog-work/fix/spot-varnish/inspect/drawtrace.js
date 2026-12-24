// Scratch probe 9: trace all canvas draw calls with target identity across a stop change.
const { chromium } = require('/Users/billyribeiro/clones/animation-catalog/tools/node_modules/playwright');

(async () => {
  const base = process.argv[2] || 'http://localhost:4174';
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await page.addInitScript(() => {
    window.__trace = [];
    window.__cid = 0;
    const origFill = CanvasRenderingContext2D.prototype.fillRect;
    const origDraw = CanvasRenderingContext2D.prototype.drawImage;
    const origClear = CanvasRenderingContext2D.prototype.clearRect;
    const origGet = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (...a) {
      const ctx = origGet.apply(this, a);
      if (ctx && !this.__cid) {
        this.__cid = ++window.__cid;
        ctx.__canvasId = this.__cid;
      }
      return ctx;
    };
    const log = (kind, ctx, args) => {
      if (window.__trace.length < 4000) window.__trace.push([kind, ctx.__canvasId, Array.from(args).slice(0, 4).map((v) => (typeof v === 'number' ? Math.round(v * 10) / 10 : v)).join(',')]);
    };
    CanvasRenderingContext2D.prototype.fillRect = function (...a) { log('fill', this, a); return origFill.apply(this, a); };
    CanvasRenderingContext2D.prototype.drawImage = function (...a) { log('draw', this, a); return origDraw.apply(this, a); };
    CanvasRenderingContext2D.prototype.clearRect = function (...a) { log('clear', this, a); return origClear.apply(this, a); };
  });
  await page.goto(base + '/patterns/image/spot-varnish-gloss-rake/', { waitUntil: 'load', timeout: 45000 });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(1200);
  const max = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
  await page.evaluate((y) => window.scrollTo(0, y), Math.round(max * 0.3));
  await page.waitForTimeout(800);
  await page.evaluate(() => { window.__trace.length = 0; window.__t0 = performance.now() | 0; });
  await page.evaluate((y) => window.scrollTo(0, y), Math.round(max * 0.6));
  await page.waitForTimeout(900);
  const out = await page.evaluate(() => {
    const t = window.__trace;
    const summary = {};
    for (const [kind, cid] of t) summary[kind + ':' + cid] = (summary[kind + ':' + cid] || 0) + 1;
    return { total: t.length, summary, tail: t.slice(-14), head: t.slice(0, 14), canvases: window.__cid };
  });
  console.log(JSON.stringify(out, null, 1));
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
