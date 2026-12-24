// Scratch probe 10: marker + toDataURL + screenshot triangulation.
const { chromium } = require('/Users/billyribeiro/clones/animation-catalog/tools/node_modules/playwright');
const fs = require('fs');

(async () => {
  const base = process.argv[2] || 'http://localhost:4174';
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await page.goto(base + '/patterns/image/spot-varnish-gloss-rake/', { waitUntil: 'load', timeout: 45000 });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(1200);
  const max = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
  await page.evaluate((y) => window.scrollTo(0, y), Math.round(max * 0.3));
  await page.waitForTimeout(900);
  const h1 = await page.evaluate(() => {
    const c = document.querySelector('[data-sheet]');
    const g = c.getContext('2d');
    return g.getImageData(200, 300, 1, 1).data.join(',');
  });
  await page.evaluate((y) => window.scrollTo(0, y), Math.round(max * 0.6));
  await page.waitForTimeout(900);
  const out = await page.evaluate(async () => {
    const c = document.querySelector('[data-sheet]');
    const g = c.getContext('2d');
    const px = g.getImageData(200, 300, 1, 1).data.join(',');
    g.save();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = '#000000';
    g.fillRect(0, 0, 60, 60);
    g.restore();
    const url = c.toDataURL('image/png').length;
    return { pxAt200_300: px, dataUrlLen: url };
  });
  await page.screenshot({ path: '/Users/billyribeiro/clones/animation-catalog-work/fix/spot-varnish/inspect/marker-shot.png', type: 'png' });
  console.log('idle stop0.3 pixel(200,300):', h1);
  console.log('stop0.6 pixel(200,300):', out.pxAt200_300, 'dataUrlLen:', out.dataUrlLen);
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
