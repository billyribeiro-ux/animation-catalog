// Work probe v2: measures the +1 s capture cost of the Pepper's ghost mid-pass repeatedly
// per variant (click -> measure -> back -> reset), reporting min/median so effects smaller
// than the run-to-run noise become visible.
import { createRequire } from 'node:module';
import { startServer, launchChromium, BROWSER_ARGS, sleep } from '/Users/billyribeiro/clones/animation-catalog/tools/lib.mjs';

const require = createRequire('/Users/billyribeiro/clones/animation-catalog/tools/package.json');
const { chromium } = require('playwright');

const ROUNDS = 4;
const VARIANTS = [
  { tag: 'base', css: [], lean: false },
  { tag: 'clone-lean', css: [], lean: true },
  { tag: 'no-ghost', css: ['[data-ghost]{display:none !important}'], lean: false },
  { tag: 'no-overlay-at-all', css: ['[data-overlay]{display:none !important}'], lean: false },
];

const server = await startServer();
const browser = await launchChromium(chromium, { args: BROWSER_ARGS });
const context = await browser.newContext({
  viewport: { width: 1280, height: 720 },
  deviceScaleFactor: 1,
  serviceWorkers: 'block',
});

for (const variant of VARIANTS) {
  const page = await context.newPage();
  await page.goto(`${server.origin}/patterns/transition/peppers-ghost-glass-reflection/`, { waitUntil: 'load', timeout: 45_000 });
  for (const css of variant.css) await page.addStyleTag({ content: css });
  if (variant.lean) {
    await page.evaluate(() => {
      document
        .querySelector('[data-ghost]')
        .querySelectorAll('p, button, figcaption, .sheenband')
        .forEach((el) => el.remove());
    });
  }
  await sleep(1200);
  const costs = [];
  for (let round = 0; round < ROUNDS; round += 1) {
    await page.locator('.ghost-trigger').click();
    const clickedAt = Date.now();
    const target = clickedAt + 1000;
    if (target > Date.now()) await sleep(target - Date.now());
    const started = Date.now();
    await page.screenshot({ type: 'png' });
    await page.screenshot({ type: 'jpeg', quality: 60 });
    costs.push(Date.now() - started);
    await page.evaluate(() => document.querySelectorAll('.ghost-return')[0].click());
    await sleep(500);
  }
  costs.sort((a, b) => a - b);
  const min = costs[0];
  const median = costs[Math.floor(costs.length / 2)];
  console.log(`${variant.tag.padEnd(24)} min ${String(min).padStart(5)} ms | median ${String(median).padStart(5)} ms | all ${costs.join(',')}`);
  await page.close();
}

await browser.close();
server.httpServer?.close?.();
process.exit(0);
