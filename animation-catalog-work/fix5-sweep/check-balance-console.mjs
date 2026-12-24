// One console check: load the balance pattern from the running server at card size
// 391x220 and print every console error, exactly like the sweep saw them.
import { BROWSER_ARGS, launchChromium, load } from '/Users/billyribeiro/clones/animation-catalog/tools/lib.mjs';

const { chromium } = await load('playwright');
const browser = await launchChromium(chromium, { args: BROWSER_ARGS });
try {
  const context = await browser.newContext({ viewport: { width: 391, height: 220 }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(`page error: ${error.message}`));
  page.on('console', (message) => {
    if (message.type() === 'error' && !/^Failed to load resource/.test(message.text())) errors.push(`console error: ${message.text()}`);
  });
  await page.goto('http://127.0.0.1:4174/patterns/pointer/drag-balance-scale-tips/', { waitUntil: 'load', timeout: 45_000 });
  await new Promise((r) => setTimeout(r, 3000));
  console.log(errors.length ? [...new Set(errors)].join('\n') : 'no errors');
  await context.close();
} finally {
  await browser.close();
}
