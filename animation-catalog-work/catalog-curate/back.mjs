// Drives a pattern forward with its gate target, then presses a second control and captures
// the page after it: checks the way back ends where it started. Read-only.
//   node /Users/billyribeiro/clones/animation-catalog-work/catalog-curate/back.mjs <id> "<selector of the way back>" [waitMs=3800]
import { BROWSER_ARGS, listPatterns, load, launchChromium, sleep, startServer } from '/Users/billyribeiro/clones/animation-catalog/tools/lib.mjs';

const [id, selector, waitArg] = process.argv.slice(2);
const pattern = listPatterns(id).find((row) => row.id === id);
const wait = Number(waitArg ?? 3800);
const { chromium } = await load('playwright');
const server = await startServer();
const browser = await launchChromium(chromium, { args: BROWSER_ARGS });
try {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, serviceWorkers: 'block' });
  const page = await context.newPage();
  page.on('pageerror', (error) => console.log(`[pageerror] ${String(error.message).slice(0, 300)}`));
  page.on('console', (message) => { if (message.type() === 'error') console.log(`[console error] ${message.text().slice(0, 200)}`); });
  await page.goto(`${server.origin}/${pattern.dir}/`, { waitUntil: 'load', timeout: 45_000 });
  await page.evaluate(() => document.fonts.ready);
  await sleep(700);
  await page.screenshot({ path: '/Users/billyribeiro/clones/animation-catalog-work/catalog-curate/back-0.png' });
  await page.locator(pattern.target).first().click({ timeout: 8000 });
  await sleep(wait);
  await page.screenshot({ path: '/Users/billyribeiro/clones/animation-catalog-work/catalog-curate/back-1.png' });
  await page.locator(selector).first().click({ timeout: 8000 });
  await sleep(wait);
  await page.screenshot({ path: '/Users/billyribeiro/clones/animation-catalog-work/catalog-curate/back-2.png' });
  await page.locator(pattern.target).first().click({ timeout: 8000 });
  await sleep(wait);
  await page.screenshot({ path: '/Users/billyribeiro/clones/animation-catalog-work/catalog-curate/back-3.png' });
  console.log(`${id}: forward, back, forward again captured`);
} finally {
  await browser.close();
  await server.close();
}
