// Scratch probe 2: screenshots at sweep stops + canvas pixel diff between stops.
const { chromium } = require('/Users/billyribeiro/clones/animation-catalog/tools/node_modules/playwright');
const fs = require('fs');

(async () => {
  const base = process.argv[2] || 'http://localhost:4174';
  const outDir = '/Users/billyribeiro/clones/animation-catalog-work/fix/spot-varnish/inspect';
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await page.goto(base + '/patterns/image/spot-varnish-gloss-rake/', { waitUntil: 'load', timeout: 45000 });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(1500);
  const max = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
  const prevBuf = {};
  for (const p of [0.0, 0.2, 0.35, 0.5, 0.65]) {
    await page.evaluate((y) => window.scrollTo(0, y), Math.round(max * p));
    await page.waitForTimeout(1400);
    const name = `shot-${String(p).replace('.', '_')}.png`;
    await page.screenshot({ path: outDir + '/' + name, type: 'png' });
    const sig = await page.evaluate(() => {
      const c = document.querySelector('[data-sheet]');
      const g = c.getContext('2d');
      const d = g.getImageData(0, 0, c.width, c.height).data;
      let sum = 0;
      for (let i = 0; i < d.length; i += 401 * 4) sum += d[i] + d[i + 1] + d[i + 2];
      return sum;
    });
    console.log(`p=${p} canvas checksum=${sig}`);
  }
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
