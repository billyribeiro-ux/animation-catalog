import { createRequire } from 'node:module';
const req = createRequire('/Users/billyribeiro/clones/animation-catalog/tools/lib.mjs');
const { chromium } = req('playwright');
const out = '/Users/billyribeiro/clones/animation-catalog-work/catalog-5000/scratch/skinned-spine-arm-reach/';
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', (e) => console.log('PAGEERROR:', e.message));
await page.goto('http://127.0.0.1:4174/patterns/gl/skinned-spine-arm-reach/', { waitUntil: 'load' });
await page.waitForTimeout(600);
await page.evaluate(() => { window.__armDebug = {}; });
await page.mouse.move(640, 360, { steps: 12 });
await page.waitForTimeout(1100);
const kids = await page.evaluate(() => {
  const s = window.__armDebug.scene;
  return s.children.map((c, i) => i + ':' + (c.type || '?') + ':' + (c.geometry && c.geometry.type || '') + ':' + (c.visible ? 'v' : 'h'));
});
console.log(JSON.stringify(kids, null, 0));
// hide the skinned arm only, screenshot
await page.evaluate(() => {
  const s = window.__armDebug.scene;
  s.children.forEach((c) => { if (c.type === 'SkinnedMesh') c.visible = false; });
});
await page.waitForTimeout(150);
await page.screenshot({ path: out + 'bisect-noarm.png' });
await page.evaluate(() => {
  const s = window.__armDebug.scene;
  s.children.forEach((c) => { if (c.type === 'SkinnedMesh') c.visible = true; });
});
await page.waitForTimeout(150);
await page.screenshot({ path: out + 'bisect-arm.png' });
await browser.close();
console.log('done');
