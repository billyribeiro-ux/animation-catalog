// Local measurement harness (scratch, read-only toward the catalog).
// Serves the catalog files through playwright route interception - no server started.
// Usage: node measure.mjs spike|cage
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';

const CATALOG = '/Users/billyribeiro/clones/animation-catalog';
const require = createRequire(path.join(CATALOG, 'tools', 'node_modules', 'package.json'));
const { chromium } = require('playwright');
const { launchChromium, BROWSER_ARGS } = await import(
  pathToFileURL(path.join(CATALOG, 'tools', 'lib.mjs')).href
);

const browser = await launchChromium(chromium, { args: BROWSER_ARGS });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.route('**/*', (route) => {
  const url = new URL(route.request().url());
  let file = path.join(CATALOG, decodeURIComponent(url.pathname));
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
  if (url.pathname !== '/' && fs.existsSync(file) && fs.statSync(file).isFile()) {
    return route.fulfill({ path: file });
  }
  return route.fulfill({ status: 404, body: 'no' });
});
page.on('console', (m) => console.log('[console]', m.type(), m.text().slice(0, 160)));
page.on('pageerror', (e) => console.log('[pageerror]', String(e).slice(0, 200)));

const which = process.argv[2];
if (which === 'spike') {
  await page.goto('http://catalog.local/patterns/transition/spike-mark-landing-clunk/', { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.click('.go-btn');
  await page.waitForTimeout(2400);
  const rects = await page.evaluate(() => {
    const out = {};
    for (const el of document.querySelectorAll('[data-piece]')) {
      const r = el.getBoundingClientRect();
      out[`piece ${el.dataset.piece}`] = `left ${r.left.toFixed(1)} top ${r.top.toFixed(1)} right ${r.right.toFixed(1)} bottom ${r.bottom.toFixed(1)}`;
    }
    for (const el of document.querySelectorAll('[data-mark]')) {
      const r = el.getBoundingClientRect();
      out[`mark ${el.dataset.mark}`] = `origin x ${r.left.toFixed(1)} y ${r.top.toFixed(1)} (v tape x ${r.left.toFixed(1)}, spans y ${(r.top - 52).toFixed(1)}..${(r.top + 6).toFixed(1)}, h tape y ${(r.top - 3).toFixed(1)}..${(r.top + 3).toFixed(1)})`;
    }
    return out;
  });
  for (const [k, v] of Object.entries(rects)) console.log(k, '=>', v);
} else {
  await page.goto('http://catalog.local/patterns/transition/vanishing-birdcage-collapse/', { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  const stage = page.locator('[data-stage]');
  const box = await stage.boundingBox();
  const sample = async (label) => {
    const data = await page.evaluate(({ w, h }) => {
      const stage = document.querySelector('[data-stage]');
      const rect = stage.getBoundingClientRect();
      const ctx = stage.getContext('2d');
      const dpr = stage.width / rect.width;
      const px = (x, y) => {
        const d = ctx.getImageData(Math.round(x * dpr), Math.round(y * dpr), 1, 1).data;
        return [d[0], d[1], d[2]];
      };
      const cx = w * 0.7;
      const baseY = h * 0.845;
      let brightest = 0;
      let brightestAt = null;
      for (let x = Math.round(cx - 260); x <= Math.round(cx + 260); x += 2) {
        for (const y of [Math.round(baseY), Math.round(baseY + 14), Math.round(baseY + 28)]) {
          const [r, g, b] = px(x, y);
          const lum = r + g + b;
          if (lum > brightest) { brightest = lum; brightestAt = [x, y, r, g, b]; }
        }
      }
      return {
        center: px(cx, baseY + 4),
        underPlateFloor: px(cx, baseY + 30),
        ringRight: px(cx + Math.round((w * 0.17 > h * 0.36 ? h * 0.36 : w * 0.17) * 1.06), baseY),
        referenceFloor: px(Math.round(w * 0.25), Math.round(baseY + 4)),
        brightest,
        brightestAt,
      };
    }, { w: box.width, h: box.height });
    console.log(label, JSON.stringify(data));
  };
  await sample('before click (frame 0 state):');
  await page.click('[data-go]');
  await page.waitForTimeout(1100);
  await sample('at ~1.1 s (frame 1 state):');
  await page.waitForTimeout(1200);
  await sample('at ~2.3 s (frame 2 state):');
  await page.screenshot({ path: '/Users/billyribeiro/clones/animation-catalog-work/fix/vanishing-birdcage-collapse/harness-settled.png' });
}
await browser.close();
