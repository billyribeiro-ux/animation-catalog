// Scratch probe 5: is the displayed canvas the one being painted?
const { chromium } = require('/Users/billyribeiro/clones/animation-catalog/tools/node_modules/playwright');

(async () => {
  const base = process.argv[2] || 'http://localhost:4174';
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await page.goto(base + '/patterns/image/spot-varnish-gloss-rake/', { waitUntil: 'load', timeout: 45000 });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(1500);
  const max = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
  await page.evaluate((y) => window.scrollTo(0, y), Math.round(max * 0.5));
  await page.waitForTimeout(1200);
  const out = await page.evaluate(async () => {
    const c = document.querySelector('[data-sheet]');
    c.__mark = 'live-one';
    const g = c.getContext('2d');
    g.save();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = '#ff0000';
    g.fillRect(3, 3, 6, 6);
    g.restore();
    const all = document.querySelectorAll('canvas');
    const connected = [...all].map((k) => ({ connected: k.isConnected, mark: k.__mark || null, w: k.width, h: k.height }));
    await new Promise((r) => setTimeout(r, 300));
    // is the red pixel still there? (erased = pattern paints THIS canvas every frame)
    const d = g.getImageData(3, 3, 1, 1).data;
    return { red: [d[0], d[1], d[2]], canvases: connected, fill: document.querySelector('[data-fill]').style.transform };
  });
  console.log(JSON.stringify(out, null, 1));
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
