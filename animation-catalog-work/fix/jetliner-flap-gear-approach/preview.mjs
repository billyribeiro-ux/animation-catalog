// Scratch preview: capture the pattern's three scroll stops so the frames can be read
// before the one gate run. Uses the catalog's own vendored tooling; touches nothing in it.
import { startServer, launchChromium, load, BROWSER_ARGS } from '/Users/billyribeiro/clones/animation-catalog/tools/lib.mjs';

const OUT = '/Users/billyribeiro/clones/animation-catalog-work/fix/jetliner-flap-gear-approach';
const server = await startServer({ port: 4319 });
const { chromium } = await load('playwright');
const browser = await launchChromium(chromium, { args: BROWSER_ARGS });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await page.goto(`${server.origin}/patterns/gl/jetliner-flap-gear-approach/`, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForSelector('canvas');
  await page.waitForTimeout(1500);
  for (const [name, stop] of [['stop0', 0], ['stop1', 0.5], ['stop2', 1]]) {
    await page.evaluate((t) => {
      window.scrollTo(0, t * (document.documentElement.scrollHeight - window.innerHeight));
    }, stop);
    await page.waitForTimeout(2600);
    await page.screenshot({ path: `${OUT}/${name}.png` });
    console.log(`captured ${name}`);
  }
} finally {
  await browser.close();
  process.exit(0);
}
