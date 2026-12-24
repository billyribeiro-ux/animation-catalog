// Scratch: sanity-check the edited pattern before the gate run.
const { chromium } = require('/Users/billyribeiro/clones/animation-catalog/tools/node_modules/playwright');

(async () => {
  const base = process.argv[2] || 'http://localhost:4174';
  const outDir = '/Users/billyribeiro/clones/animation-catalog-work/fix/spot-varnish/inspect';
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push('PAGE ERROR: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('CONSOLE: ' + m.text()); });
  await page.goto(base + '/patterns/image/spot-varnish-gloss-rake/', { waitUntil: 'load', timeout: 45000 });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(1500);
  const max = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
  for (const p of [0, 0.5, 1]) {
    await page.evaluate((y) => window.scrollTo(0, y), Math.round(max * p));
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `${outDir}/new-${p}.png`, type: 'png' });
    const info = await page.evaluate(() => ({
      state: document.querySelector('[data-state]').textContent,
      rake: document.querySelector('[data-rake]').textContent,
      fill: document.querySelector('[data-fill]').style.transform,
    }));
    console.log(`p=${p}`, JSON.stringify(info));
  }
  console.log(errors.length ? errors.join('\n') : 'no page errors');
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
