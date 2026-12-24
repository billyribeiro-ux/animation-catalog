// Look at one pattern at the size of a gallery card: loads it in a W×H frame, drives its
// interaction as the gate does, and writes the three frames plus a short description of the
// page (canvas sizes, the target's box, scroll range, errors) so a failure can be judged by
// eye. Read-only for the catalog.
//   node /tmp/catalog-curate3/cardlook3.mjs <id> [width=391] [height=220] [dpr=1]
import fs from 'node:fs';
import path from 'node:path';
import { BROWSER_ARGS, ROOT, launchChromium, load, listPatterns, sleep } from '/Users/billyribeiro/clones/animation-catalog/tools/lib.mjs';

const [id, widthArg, heightArg, dprArg] = process.argv.slice(2);
const W = Number(widthArg ?? 391);
const H = Number(heightArg ?? 220);
const dpr = Number(dprArg ?? 1);
const pattern = listPatterns(id ?? '')[0];
if (!pattern) {
  console.error('no such pattern');
  process.exit(2);
}
const { PNG } = await load('pngjs');
const { chromium } = await load('playwright');
const browser = await launchChromium(chromium, { args: BROWSER_ARGS });
const outDir = '/tmp/catalog-curate3/look';
fs.mkdirSync(outDir, { recursive: true });
try {
  const context = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: dpr, serviceWorkers: 'block' });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(`${String(error.message).split('\n')[0].slice(0, 200)} ${/main\.js:\d+:\d+/.exec(String(error.stack ?? ''))?.[0] ?? ''}`));
  page.on('console', (message) => { if (message.type() === 'error' || message.type() === 'warning') errors.push(`${message.type()} ${message.text().slice(0, 200)}`); });
  await page.setContent(`<!doctype html><html><head><style>html,body{margin:0;background:#808080;overflow:hidden}iframe{display:block;border:0;width:${W}px;height:${H}px}</style></head><body><iframe name="pf"></iframe></body></html>`);
  const frame = page.frame({ name: 'pf' });
  const navigated = page.waitForEvent('framenavigated', (item) => item === frame, { timeout: 45_000 });
  await page.evaluate((url) => { document.querySelector('iframe').src = url; }, `http://127.0.0.1:4174/${pattern.dir}/`);
  await navigated;
  await frame.waitForLoadState('load', { timeout: 45_000 });
  await frame.evaluate(() => document.fonts.ready);
  const interaction = pattern.interaction ?? 'scroll';
  const step = pattern.stepMs ?? pattern.settleMs ?? 650;
  const describe = () => frame.evaluate((selector) => {
    const box = (element) => {
      if (!element) return null;
      const rect = element.getBoundingClientRect();
      return `${Math.round(rect.x)},${Math.round(rect.y)} ${Math.round(rect.width)}×${Math.round(rect.height)}`;
    };
    let target = null;
    try {
      target = document.querySelector(selector);
    } catch {}
    return {
      viewport: `${innerWidth}×${innerHeight}`,
      document: `${document.scrollingElement.scrollWidth}×${document.scrollingElement.scrollHeight}`,
      canvases: [...document.querySelectorAll('canvas')].map((canvas) => `${canvas.width}×${canvas.height} attr, css ${canvas.clientWidth}×${canvas.clientHeight}`),
      target: target ? `${target.tagName.toLowerCase()}${typeof target.className === 'string' && target.className ? '.' + target.className.trim().split(/\s+/)[0] : ''} at ${box(target)}` : 'not found',
      body: box(document.body),
      firstChildren: [...document.body.children].slice(0, 6).map((element) => `${element.tagName.toLowerCase()}${typeof element.className === 'string' && element.className ? '.' + element.className.trim().split(/\s+/)[0] : ''} ${box(element)}`),
      text: document.body.innerText.replace(/\s+/g, ' ').slice(0, 160),
    };
  }, pattern.target ?? 'body');
  const snap = async (name) => {
    const file = path.join(outDir, `${id.replace(/[^\w.-]+/g, '_')}-${W}x${H}-${name}.png`);
    fs.writeFileSync(file, await page.screenshot({ type: 'png' }));
    return path.basename(file);
  };
  const files = [];
  const started = performance.now();
  if (interaction === 'time') await sleep(pattern.firstMs ?? 250);
  else await sleep(700);
  const info = await describe();
  files.push(await snap('0'));
  if (interaction === 'scroll') {
    const range = await frame.evaluate(() => Math.max(0, document.scrollingElement.scrollHeight - innerHeight));
    const stops = Array.isArray(pattern.stops) && pattern.stops.length === 3 ? pattern.stops : [0, 0.5, 1];
    for (const [index, ratio] of stops.slice(1).entries()) {
      await frame.evaluate((top) => window.scrollTo(0, top), Math.round(range * ratio));
      await sleep(Math.max(600, pattern.settleMs ?? 500));
      files.push(await snap(String(index + 1)));
    }
  } else if (interaction === 'time') {
    const first = pattern.firstMs ?? 250;
    for (const index of [1, 2]) {
      const targetAt = started + first + step * index;
      if (targetAt > performance.now()) await sleep(targetAt - performance.now());
      files.push(await snap(String(index)));
    }
  } else {
    const target = frame.locator(pattern.target).first();
    const box = await target.boundingBox();
    if (interaction === 'hover' && box) await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 12 });
    if (interaction === 'click') await target.click({ timeout: 8000 });
    if (interaction === 'type') {
      await target.click({ timeout: 8000 });
      await page.keyboard.type(pattern.text ?? 'hello', { delay: 30 });
    }
    if (interaction === 'drag' && box) {
      const from = [box.x + box.width / 2, box.y + box.height / 2];
      await page.mouse.move(...from, { steps: 4 });
      await page.mouse.down();
      await page.mouse.move(from[0] - 80, from[1], { steps: 10 });
    }
    await sleep(step);
    files.push(await snap('1'));
    if (interaction === 'hover' && box) await page.mouse.move(box.x + box.width * 0.3, box.y + box.height * 0.7, { steps: 8 });
    if (interaction === 'drag') await page.mouse.move(box.x + box.width / 2 - 160, box.y + box.height / 2, { steps: 10 });
    await sleep(step);
    files.push(await snap('2'));
    if (interaction === 'drag') await page.mouse.up();
  }
  console.log(`${id} at ${W}×${H} (interaction ${interaction}${pattern.target ? `, target ${pattern.target}` : ''}):`);
  for (const [key, value] of Object.entries(info)) console.log(`  ${key}: ${Array.isArray(value) ? value.join(' | ') : value}`);
  console.log(`  errors: ${errors.length ? errors.join(' | ') : 'none'}`);
  console.log(`  frames: ${files.map((file) => path.join(outDir, file)).join(' ')}`);
} finally {
  await browser.close();
}
