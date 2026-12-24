// One picture of the gallery's viewer as a visitor sees it. Read-only.
import { BROWSER_ARGS, launchChromium, load, sleep } from '/Users/billyribeiro/clones/animation-catalog/tools/lib.mjs';
const { chromium } = await load('playwright');
const browser = await launchChromium(chromium, { args: BROWSER_ARGS });
try {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, serviceWorkers: 'block' });
  const page = await context.newPage();
  await page.goto('http://127.0.0.1:4174/', { waitUntil: 'load', timeout: 45_000 });
  await page.selectOption('#category', 'canvas');
  await page.fill('#search', 'ant-tunnel-burrow-network');
  await sleep(400);
  await page.locator('article.card[data-id="canvas.ant-tunnel-burrow-network"] .play').click();
  await sleep(2600);
  await page.screenshot({ path: '/tmp/catalog-curate3/look/viewer-open.png' });
  await page.locator('#viewer-close').click();
  await sleep(400);
  await page.screenshot({ path: '/tmp/catalog-curate3/look/card-full-size.png', clip: { x: 0, y: 140, width: 460, height: 620 } });
} finally {
  await browser.close();
}
