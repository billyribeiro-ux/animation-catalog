// Samples the lint roller's drum height every 250 ms through a forward pass, the way back
// and a second pass, with and without the gate's clock patch. Read-only.
//   node /Users/billyribeiro/clones/animation-catalog-work/catalog-curate/back2.mjs [patch]
import { BROWSER_ARGS, listPatterns, load, launchChromium, sleep, startServer } from '/Users/billyribeiro/clones/animation-catalog/tools/lib.mjs';

const patch = process.argv.includes('patch');
const pattern = listPatterns('transition.lint-roller-fuzz-lift')[0];
const { chromium } = await load('playwright');
const server = await startServer();
const browser = await launchChromium(chromium, { args: BROWSER_ARGS });
const sample = async (page, selector, label) => {
  await page.locator(selector).first().click({ timeout: 8000 });
  const start = performance.now();
  const out = [];
  for (let i = 0; i < 16; i++) {
    await sleep(250);
    const y = await page.evaluate(() => document.querySelector('[data-rig]').style.transform);
    out.push(`${Math.round(performance.now() - start)}:${Math.round(parseFloat(/,\s*([-\d.]+)px/.exec(y)[1]))}`);
  }
  console.log(`${label}: ${out.join('  ')}`);
};
try {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, serviceWorkers: 'block' });
  const page = await context.newPage();
  page.on('pageerror', (error) => console.log(`[pageerror] ${String(error.message).slice(0, 300)}`));
  if (patch) {
    await page.route('**/vendor/gsap/gsap-core.js', async (route) => {
      const response = await route.fetch();
      await route.fulfill({ response, body: `${await response.text()}\ngsap.ticker.lagSmoothing(0);\n` });
    });
  }
  await page.goto(`${server.origin}/${pattern.dir}/`, { waitUntil: 'load', timeout: 45_000 });
  await page.evaluate(() => document.fonts.ready);
  await sleep(700);
  console.log(patch ? 'with the clock patch' : 'without the patch');
  await sample(page, '.roller-go', 'forward');
  await sleep(800);
  await sample(page, '.roller-back', 'back');
  await sleep(800);
  const visible = await page.locator('.roller-go').first().isVisible();
  console.log(`forward button visible after the way back: ${visible}`);
} finally {
  await browser.close();
  await server.close();
}
