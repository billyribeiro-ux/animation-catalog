// Reproduce the phone-size failure of text.neon-flicker: load the pattern's own page at
// phone viewports and at the gate's desktop viewport, capturing console errors and page errors.
import { BROWSER_ARGS, ROOT, launchChromium, load, startServer, sleep } from '/Users/billyribeiro/clones/animation-catalog/tools/lib.mjs';

const VIEWPORTS = [
  { name: 'phone-360x640', width: 360, height: 640 },
  { name: 'phone-390x844', width: 390, height: 844 },
  { name: 'desktop-1280x720', width: 1280, height: 720 },
];

const url = process.argv[2] || 'http://127.0.0.1:4174/patterns/text/neon-flicker/index.html';
const rounds = Number(process.argv[3] || 1);

const { chromium } = await load('playwright');
const browser = await launchChromium(chromium, { args: BROWSER_ARGS });

for (const vp of VIEWPORTS) {
  for (let round = 0; round < rounds; round++) {
    const context = await browser.newContext({
      viewport: { width: vp.width, height: vp.height },
      deviceScaleFactor: 2,
    });
    const page = await context.newPage();
    const consoleErrors = [];
    const pageErrors = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error' || msg.type() === 'warning') {
        consoleErrors.push({ type: msg.type(), text: msg.text() });
      }
    });
    page.on('pageerror', (error) => {
      pageErrors.push({ message: error.message, stack: error.stack });
    });
    try {
      await page.goto(url, { waitUntil: 'load', timeout: 20000 });
    } catch (error) {
      consoleErrors.push({ type: 'goto', text: String(error) });
    }
    await sleep(6500);
    const tag = `${vp.name} round ${round + 1}`;
    if (pageErrors.length || consoleErrors.length) {
      console.log(`\n=== ${tag}: FAIL ===`);
      for (const e of pageErrors) {
        console.log(`pageerror: ${e.message}`);
        console.log(e.stack);
      }
      for (const e of consoleErrors) console.log(`console.${e.type}: ${e.text}`);
    } else {
      console.log(`${tag}: clean`);
    }
    await context.close();
  }
}
await browser.close();
