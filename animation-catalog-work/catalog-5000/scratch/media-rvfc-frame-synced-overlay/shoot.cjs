// Shoots the 120 frames of the clip with the catalog's own Playwright Chromium.
// Run: NODE_PATH=/Users/billyribeiro/clones/animation-catalog/tools/node_modules node shoot.cjs
const { chromium } = require('playwright');
const path = require('path');

const OUT = path.join(__dirname, 'frames');
const GEN = 'file://' + path.join(__dirname, 'gen.html');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1200, height: 600 } });
  for (let f = 0; f < 120; f++) {
    await page.goto(`${GEN}?f=${f}`, { waitUntil: 'load' });
    await page.waitForTimeout(40);
    await page.screenshot({ path: path.join(OUT, `f${String(f).padStart(3, '0')}.png`), clip: { x: 0, y: 0, width: 1200, height: 600 } });
  }
  await browser.close();
  console.log('done');
})().catch((e) => { console.error(e); process.exit(1); });
