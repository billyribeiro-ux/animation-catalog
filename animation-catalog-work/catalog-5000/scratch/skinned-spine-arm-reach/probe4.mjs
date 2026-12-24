// Probe: p2 with a gate-like click and p3 with gate-like pointer timing, screenshots at gate times.
import { createRequire } from 'node:module';
const req = createRequire('/Users/billyribeiro/clones/animation-catalog/tools/lib.mjs');
const { chromium } = req('playwright');
const out = '/Users/billyribeiro/clones/animation-catalog-work/catalog-5000/scratch/skinned-spine-arm-reach/';
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });

// p2: click center, capture at ~1.07s and ~2.08s.
{
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (e) => console.log('P2 PAGEERROR:', e.message));
  await page.goto('http://127.0.0.1:4174/patterns/gl/click-decal-splat-on-object/', { waitUntil: 'load' });
  await page.waitForTimeout(600);
  await page.mouse.move(640, 360);
  await page.mouse.down(); await page.mouse.up();
  await page.waitForTimeout(1070);
  await page.screenshot({ path: out + 'p2-1.png' });
  await page.waitForTimeout(1000);
  await page.screenshot({ path: out + 'p2-2.png' });
  await page.close();
}
// p3: pointer to center in 12 quick steps, screenshot at 1.06s after move start; then to (30,70), 2.06s.
{
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (e) => console.log('P3 PAGEERROR:', e.message));
  await page.goto('http://127.0.0.1:4174/patterns/gl/skinned-spine-arm-reach/', { waitUntil: 'load' });
  await page.waitForTimeout(800);
  const t0 = Date.now();
  await page.mouse.move(640, 360, { steps: 12 });
  const dt = 1061 - (Date.now() - t0);
  if (dt > 0) await page.waitForTimeout(dt);
  await page.screenshot({ path: out + 'p3-1.png' });
  const t1 = Date.now();
  await page.mouse.move(384, 504, { steps: 12 });
  const dt2 = 2064 - (Date.now() - t1) - 1000;
  if (dt2 > 0) await page.waitForTimeout(dt2);
  await page.screenshot({ path: out + 'p3-2.png' });
  await page.close();
}
await browser.close();
console.log('probe4 done');
