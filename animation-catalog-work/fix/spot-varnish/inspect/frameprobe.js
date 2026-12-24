// Scratch probe 7: per-frame correlation of fill, canvas bytes, gradient args.
const { chromium } = require('/Users/billyribeiro/clones/animation-catalog/tools/node_modules/playwright');

(async () => {
  const base = process.argv[2] || 'http://localhost:4174';
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await page.addInitScript(() => {
    window.__lastGrad = null;
    const orig = CanvasRenderingContext2D.prototype.createLinearGradient;
    CanvasRenderingContext2D.prototype.createLinearGradient = function (x0, y0, x1, y1) {
      window.__lastGrad = [Math.round(x0), Math.round(y0), Math.round(x1), Math.round(y1)];
      return orig.call(this, x0, y0, x1, y1);
    };
  });
  await page.goto(base + '/patterns/image/spot-varnish-gloss-rake/', { waitUntil: 'load', timeout: 45000 });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(1200);
  const max = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
  await page.evaluate((y) => window.scrollTo(0, y), Math.round(max * 0.3));
  await page.waitForTimeout(1000);
  const rows = await page.evaluate(async () => {
    const out = [];
    const c = document.querySelector('[data-sheet]');
    const g = c.getContext('2d');
    for (let k = 0; k < 10; k++) {
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const d = g.getImageData(0, 0, c.width, c.height).data;
      let sum = 0;
      for (let i = 0; i < d.length; i += 977 * 4) sum = (sum * 31 + d[i] + d[i + 1] + d[i + 2]) | 0;
      out.push({
        fill: document.querySelector('[data-fill]').style.transform,
        sum,
        grad: window.__lastGrad,
      });
    }
    return out;
  });
  // second stop
  await page.evaluate((y) => window.scrollTo(0, y), Math.round(max * 0.6));
  await page.waitForTimeout(1000);
  rows.push(...(await page.evaluate(async () => {
    const out = [];
    const c = document.querySelector('[data-sheet]');
    const g = c.getContext('2d');
    for (let k = 0; k < 5; k++) {
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const d = g.getImageData(0, 0, c.width, c.height).data;
      let sum = 0;
      for (let i = 0; i < d.length; i += 977 * 4) sum = (sum * 31 + d[i] + d[i + 1] + d[i + 2]) | 0;
      out.push({
        fill: document.querySelector('[data-fill]').style.transform,
        sum,
        grad: window.__lastGrad,
      });
    }
    return out;
  })));
  for (const r of rows) console.log(JSON.stringify(r));
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
