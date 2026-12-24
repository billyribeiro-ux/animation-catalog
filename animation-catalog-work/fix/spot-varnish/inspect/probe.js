// Scratch probe: read the live pattern's canvas at several scroll stops (read-only).
const { chromium } = require('/Users/billyribeiro/clones/animation-catalog/tools/node_modules/playwright');

(async () => {
  const base = process.argv[2] || 'http://localhost:4174';
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (e) => console.log('PAGE ERROR:', e.message));
  page.on('console', (m) => { if (m.type() === 'error') console.log('CONSOLE ERROR:', m.text()); });
  await page.goto(base + '/patterns/image/spot-varnish-gloss-rake/', { waitUntil: 'load', timeout: 45000 });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(1500);
  const max = await page.evaluate(() => Math.max(0, document.documentElement.scrollHeight - window.innerHeight));
  console.log('scrollRange', max);
  for (const p of [0.2, 0.35, 0.5, 0.65, 0.85, 1.0]) {
    await page.evaluate((y) => window.scrollTo(0, y), Math.round(max * p));
    await page.waitForTimeout(1400);
    const out = await page.evaluate(() => {
      const c = document.querySelector('[data-sheet]');
      const g = c.getContext('2d');
      const W = c.width, H = c.height;
      const x0 = Math.round(0.09 * W), y0 = Math.round(0.125 * H);
      const pw = Math.round(0.82 * W), ph = Math.round(0.545 * H);
      const d = g.getImageData(x0, y0, pw, ph).data;
      const COLS = 14, ROWS = 10;
      const rows = [];
      for (let ry = 0; ry < ROWS; ry++) {
        let s = '';
        for (let cx = 0; cx < COLS; cx++) {
          let r = 0, gg = 0, b = 0, n = 0;
          const xs = Math.floor(cx * pw / COLS), xe = Math.floor((cx + 1) * pw / COLS);
          const ys = Math.floor(ry * ph / ROWS), ye = Math.floor((ry + 1) * ph / ROWS);
          for (let y = ys; y < ye; y += 2) for (let x = xs; x < xe; x += 2) {
            const i = (pw * y + x) << 2; r += d[i]; gg += d[i + 1]; b += d[i + 2]; n++;
          }
          r /= n; gg /= n; b /= n;
          const sp = Math.max(r, gg, b) - Math.min(r, gg, b);
          s += sp < 4 ? '0' : sp < 8 ? '1' : sp < 14 ? '2' : sp < 24 ? '3' : sp < 40 ? '4' : '5';
        }
        rows.push(s);
      }
      const fill = document.querySelector('[data-fill]').style.transform;
      const state = document.querySelector('[data-state]').textContent;
      const rake = document.querySelector('[data-rake]').textContent;
      return { rows: rows.join('\n'), fill, state, rake, W, H };
    });
    console.log(`=== p=${p} fill=${out.fill} state="${out.state}" rake="${out.rake}" canvas ${out.W}x${out.H}`);
    console.log(out.rows);
  }
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
