// cardshot: drive one pattern by hand at the size of a gallery card, to see what a failed
// card-size check does not say. The page is loaded in the same framed probe page the card
// check uses (same origin, an iframe the size of the card), a still is taken before the
// pointer arrives, then the pointer is moved over a grid of twelve points with one still
// after each; for a click, drag or type pattern the same interaction is driven at the end.
// Every still is written to a folder under catalog-curate3/cardshot/ and one sheet holds them
// all in order (four across: before, then row by row of the grid). Writes nothing into the
// catalog.
// Usage: node tools/cardshot.mjs <id> [width=391] [height=220] [dpr=1] [port=4174]
import fs from 'node:fs';
import path from 'node:path';
import { BROWSER_ARGS, listPatterns, load, launchChromium, sleep } from '/Users/billyribeiro/clones/animation-catalog/tools/lib.mjs';

const [id, wArg, hArg, dprArg, portArg] = process.argv.slice(2);
if (!id) { console.error('usage: node tools/cardshot.mjs <id> [width] [height] [dpr] [port]'); process.exit(2); }
const W = +(wArg || 391), H = +(hArg || 220), dpr = +(dprArg || 1), port = +(portArg || 4174);
const origin = `http://127.0.0.1:${port}`;
const out = path.join('/Users/billyribeiro/clones/animation-catalog-work/catalog-curate3/cardshot', `${id}-${W}x${H}-dpr${dpr}-${new Date().toISOString().slice(11, 19).replace(/:/g, '')}`);
fs.mkdirSync(out, { recursive: true });

const { PNG } = await load('pngjs');
const pm = await load('pixelmatch');
const pixelmatch = typeof pm === 'function' ? pm : pm.default;
const decode = (buffer) => PNG.sync.read(buffer);
const share = (a, b) => pixelmatch(a.data, b.data, null, a.width, a.height, { threshold: 0.12 }) / (a.width * a.height);

const pattern = listPatterns(id).find((row) => row.id === id);
if (!pattern) { console.error(`no pattern ${id}`); process.exit(1); }
const { chromium } = await load('playwright');
const browser = await launchChromium(chromium, { args: BROWSER_ARGS });
const probeUrl = `${origin}/__cardprobe.html`;
const probePage = `<!doctype html><html><head><style>html,body{margin:0;background:#808080;overflow:hidden}iframe{display:block;border:0;width:${W}px;height:${H}px}</style></head><body><iframe id="f" name="pf" title="pattern"></iframe></body></html>`;

try {
  const context = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: dpr, serviceWorkers: 'block' });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(String(error).slice(0, 200)));
  await page.route(probeUrl, (route) => route.fulfill({ status: 200, contentType: 'text/html', body: probePage }));
  await page.goto(probeUrl);
  const frame = page.frame({ name: 'pf' });
  const navigated = page.waitForEvent('framenavigated', (item) => item === frame, { timeout: 45_000 });
  await page.evaluate((url) => { document.getElementById('f').src = url; }, `${origin}/${pattern.dir}/`);
  await navigated;
  await frame.waitForLoadState('load', { timeout: 45_000 });
  await frame.evaluate(() => document.fonts.ready);
  await frame.evaluate(() => new Promise((resolve) => requestAnimationFrame(resolve)));
  await sleep(900);

  const stills = [];
  const snap = async (label) => {
    const image = decode(await page.screenshot({ type: 'png' }));
    fs.writeFileSync(path.join(out, `${String(stills.length).padStart(2, '0')}-${label}.png`), PNG.sync.write(image));
    stills.push({ label, image });
    return image;
  };
  const before = await snap('before');
  let previous = before;
  const report = [];
  const record = (label, image) => {
    const line = `${label.padEnd(14)} changed from before ${(share(before, image) * 100).toFixed(2)}%, from the last ${(share(previous, image) * 100).toFixed(2)}%`;
    report.push(line);
    previous = image;
  };

  for (const fy of [0.3, 0.55, 0.8]) {
    for (const fx of [0.15, 0.38, 0.62, 0.85]) {
      await page.mouse.move(fx * W, fy * H, { steps: 10 });
      await sleep(900);
      record(`${Math.round(fx * 100)}% ${Math.round(fy * 100)}%`, await snap(`x${Math.round(fx * 100)}y${Math.round(fy * 100)}`));
    }
  }
  // The pattern's own interaction, at the target the gate uses.
  const interaction = pattern.interaction;
  if (interaction === 'click' || interaction === 'drag' || interaction === 'type') {
    const target = frame.locator(pattern.target).first();
    const box = await target.boundingBox().catch(() => null);
    if (!box) {
      report.push(`target ${pattern.target} has no box at this size`);
    } else {
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 10 });
      if (interaction === 'click') await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
      if (interaction === 'drag') {
        await page.mouse.down();
        await page.mouse.move(box.x + box.width * 0.8, box.y + box.height / 2, { steps: 12 });
      }
      if (interaction === 'type') { await target.click({ timeout: 8000 }).catch((error) => report.push(`type: ${String(error).slice(0, 120)}`)); }
      await sleep(1100);
      record(`${interaction} +1.1 s`, await snap(`${interaction}-1`));
      await sleep(1000);
      record(`${interaction} +2.1 s`, await snap(`${interaction}-2`));
      if (interaction === 'drag') await page.mouse.up();
    }
  }

  // One sheet, four across, in order.
  const cols = 4, rows = Math.ceil(stills.length / cols);
  const sheet = new PNG({ width: cols * W, height: rows * H });
  sheet.data.fill(128);
  stills.forEach((still, index) => PNG.bitblt(still.image, sheet, 0, 0, W, H, (index % cols) * W, Math.floor(index / cols) * H));
  fs.writeFileSync(path.join(out, 'sheet.png'), PNG.sync.write(sheet));

  const size = await frame.evaluate(() => ({ w: innerWidth, h: innerHeight, sw: document.scrollingElement.scrollWidth, sh: document.scrollingElement.scrollHeight }));
  console.log(`${id} at ${W}x${H} dpr ${dpr}: frame ${size.w}x${size.h}, document ${size.sw}x${size.sh}, page errors ${errors.length}${errors.length ? ` (${errors[0]})` : ''}`);
  console.log(`still 00 is before any pointer; the grid then runs left to right, top row first`);
  for (const line of report) console.log(line);
  console.log(`stills and sheet in ${out}`);
} finally {
  await browser.close();
}
