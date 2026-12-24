// Scratch probe 3: sample canvas during the lerp after a scroll jump.
const { chromium } = require('/Users/billyribeiro/clones/animation-catalog/tools/node_modules/playwright');

(async () => {
  const base = process.argv[2] || 'http://localhost:4174';
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await page.goto(base + '/patterns/image/spot-varnish-gloss-rake/', { waitUntil: 'load', timeout: 45000 });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(1500);
  const max = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
  // jump to 0.65 and sample fill + a checksum every 120ms
  await page.evaluate((y) => window.scrollTo(0, y), Math.round(max * 0.65));
  for (let t = 0; t < 2200; t += 120) {
    const out = await page.evaluate(() => {
      const c = document.querySelector('[data-sheet]');
      const g = c.getContext('2d');
      const d = g.getImageData(0, 0, c.width, c.height).data;
      let sum = 0;
      for (let i = 0; i < d.length; i += 397 * 4) sum += d[i] + d[i + 1] + d[i + 2];
      const fill = document.querySelector('[data-fill]').style.transform;
      return { sum, fill };
    });
    console.log(`t=${t}ms fill=${out.fill} checksum=${out.sum}`);
    await page.waitForTimeout(120);
  }
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
