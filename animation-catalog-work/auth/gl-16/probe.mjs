// Diagnostic probe: opens a pattern page, waits, then reports canvas state, rAF liveness,
// and whether anything renders, plus a screenshot.
import { BROWSER_ARGS, ROOT, launchChromium, load, sleep, startServer } from '/Users/billyribeiro/clones/animation-catalog/tools/lib.mjs';

const ids = process.argv.slice(2);
const { chromium } = await load('playwright');
const server = await startServer();
const browser = await launchChromium(chromium, { args: BROWSER_ARGS });
try {
  for (const id of ids) {
    const dir = `patterns/gl/${id.replace(/^gl\./, '')}`;
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(`page error: ${e.message}`));
    page.on('console', (m) => {
      if (m.type() === 'error' || m.type() === 'warning') errors.push(`${m.type()}: ${m.text()}`);
    });
    await page.addInitScript(() => {
      window.__errs = [];
      window.addEventListener('error', (e) => window.__errs.push(`error: ${e.message} @ ${e.filename}:${e.lineno}`));
      window.addEventListener('unhandledrejection', (e) => window.__errs.push(`rejection: ${e.reason}`));
    });
    await page.goto(`${server.origin}/${dir}/`, { waitUntil: 'load', timeout: 45000 });
    await sleep(3500);
    const early = await page.evaluate(() => ({
      errs: window.__errs,
      stage: (document.querySelector('.stage') || {}).innerHTML,
      scripts: [...document.querySelectorAll('script')].map((s) => s.src || 'inline'),
      res: performance.getEntriesByType('resource').map((r) => `${r.name} ${r.responseStatus ?? ''}`).slice(-12),
    }));
    console.log(JSON.stringify(early, null, 1).slice(0, 2000));
    const info = await page.evaluate(async () => {
      const canvas = document.querySelector('.stage canvas');
      if (!canvas) return { canvas: 'missing' };
      const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
      // Count rAF over 600ms
      const raf = await new Promise((resolve) => {
        let n = 0;
        const tick = () => { n += 1; if (n < 40) requestAnimationFrame(tick); };
        requestAnimationFrame(tick);
        setTimeout(() => resolve(n), 600);
      });
      // Sample pixels straight from the GL draw buffer
      let pixels = 'n/a';
      if (gl) {
        const buf = new Uint8Array(4 * 100);
        for (let i = 0; i < 100; i++) {
          gl.readPixels(
            Math.floor((i % 10) * 100), Math.floor(Math.floor(i / 10) * 60), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, buf, i * 4
          );
        }
        pixels = Array.from(buf.slice(0, 40)).join(',');
      }
      return {
        canvas: `${canvas.width}x${canvas.height} css ${canvas.clientWidth}x${canvas.clientHeight}`,
        gl: gl ? 'yes' : 'no',
        rafTicks: raf,
        pixels,
      };
    });
    console.log(`=== ${id}`);
    console.log(JSON.stringify(info));
    for (const e of [...new Set(errors)].slice(0, 10)) console.log(e.slice(0, 500));
    await page.screenshot({ path: `/Users/billyribeiro/clones/animation-catalog-work/auth/gl-16/probe-${id.split('.')[1]}.png` });
    await context.close();
  }
} finally {
  await browser.close();
  await new Promise((resolve) => server.close(resolve));
  process.exit(0);
}
