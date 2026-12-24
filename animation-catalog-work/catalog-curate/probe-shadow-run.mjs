// Serves the catalog root with the probe page copied in, screenshots it in the gate's browser,
// and measures how much shadow lies under the instanced boxes (left) and the single meshes (right).
import fs from 'node:fs';
import { BROWSER_ARGS, launchChromium, load, sleep, startServer } from '/Users/billyribeiro/clones/animation-catalog/tools/lib.mjs';
const ROOT = '/Users/billyribeiro/clones/animation-catalog';
const target = `${ROOT}/probe-shadow-tmp.html`;
fs.copyFileSync('/Users/billyribeiro/clones/animation-catalog-work/catalog-check/probe-shadow/page.html', target);
const server = await startServer({ port: 0, root: ROOT });
const { chromium } = await load('playwright');
const { PNG } = await load('pngjs');
const browser = await launchChromium(chromium, { args: BROWSER_ARGS });
try {
  const context = await browser.newContext({ viewport: { width: 1000, height: 600 }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  page.on('pageerror', (error) => console.log('pageerror', error.message));
  page.on('console', (message) => { if (message.type() === 'error' || message.type() === 'warning') console.log('console', message.type(), message.text().slice(0, 200)); });
  await page.goto(`${server.origin}/probe-shadow-tmp.html`, { waitUntil: 'load', timeout: 45_000 });
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 30_000 });
  await sleep(500);
  const image = PNG.sync.read(await page.screenshot({ type: 'png' }));
  fs.writeFileSync('/Users/billyribeiro/clones/animation-catalog-work/catalog-check/probe-shadow/shot.png', PNG.sync.write(image));
  // darkness share of the ground band under each group (ground is near-white; shadow is dark)
  const band = (x0, x1) => {
    let dark = 0;
    let total = 0;
    for (let y = 330; y < 520; y++) {
      for (let x = x0; x < x1; x++) {
        const i = (y * image.width + x) * 4;
        total++;
        if (image.data[i] < 120 && image.data[i + 1] < 120 && image.data[i + 2] < 120) dark++;
      }
    }
    return ((dark / total) * 100).toFixed(1);
  };
  console.log(`dark share of the ground: instanced group ${band(120, 420)}%, single-mesh group ${band(580, 880)}%`);
} finally {
  await browser.close();
  await server.close();
  fs.rmSync(target, { force: true });
}
