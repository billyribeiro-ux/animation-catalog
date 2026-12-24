// Dump skeleton bind state from the live page.
import { createRequire } from 'node:module';
const req = createRequire('/Users/billyribeiro/clones/animation-catalog/tools/lib.mjs');
const { chromium } = req('playwright');
const url = 'http://127.0.0.1:4174/patterns/gl/skinned-spine-arm-reach/';
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', (e) => console.log('PAGEERROR:', e.message));
await page.goto(url, { waitUntil: 'load' });
await page.waitForTimeout(1200);
const info = await page.evaluate(() => {
  const scene = document.querySelector('[data-stage]').firstChild; // canvas
  // Reach into the module via a hack: find objects through THREE devtools is unavailable,
  // so re-derive expected numbers instead: we cannot access module scope.
  return null;
});
// Instead: instrument by re-importing the module with a window hook is not possible;
// fall back: report bones via scene graph using __THREE_DEVTOOLS__ if present.
const dev = await page.evaluate(() => {
  const hooks = window.__THREE_DEVTOOLS__;
  return hooks ? 'devtools-hook-present' : 'no-hook';
});
console.log('dev:', dev);
await browser.close();
console.log('done');
