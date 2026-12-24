// Scratch probe 4: instrument createLinearGradient + drawImage to see real arguments.
const { chromium } = require('/Users/billyribeiro/clones/animation-catalog/tools/node_modules/playwright');

(async () => {
  const base = process.argv[2] || 'http://localhost:4174';
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await page.addInitScript(() => {
    window.__grads = [];
    const orig = CanvasRenderingContext2D.prototype.createLinearGradient;
    CanvasRenderingContext2D.prototype.createLinearGradient = function (x0, y0, x1, y1) {
      window.__grads.push([Math.round(x0), Math.round(y0), Math.round(x1), Math.round(y1)]);
      return orig.call(this, x0, y0, x1, y1);
    };
    window.__draws = 0;
    const od = CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage = function (...a) {
      window.__draws++;
      return od.apply(this, a);
    };
  });
  await page.goto(base + '/patterns/image/spot-varnish-gloss-rake/', { waitUntil: 'load', timeout: 45000 });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(1500);
  const max = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
  for (const p of [0.2, 0.5, 0.65]) {
    await page.evaluate(() => { window.__grads.length = 0; window.__draws = 0; });
    await page.evaluate((y) => window.scrollTo(0, y), Math.round(max * p));
    await page.waitForTimeout(1200);
    const out = await page.evaluate(() => ({ grads: window.__grads.slice(0, 12), n: window.__grads.length, draws: window.__draws, fill: document.querySelector('[data-fill]').style.transform }));
    console.log(`p=${p} fill=${out.fill} gradientCallsDuringStop=${out.n} drawImageCalls=${out.draws}`);
    console.log('  first grads:', JSON.stringify(out.grads));
  }
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
