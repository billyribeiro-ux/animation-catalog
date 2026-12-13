// Phone probe: a pattern page at its own address in a phone-sized window (390×844 at density 2,
// touch only, no mouse). Measures what the gate never has, because it drives every page at
// 1280×720 with a mouse: does the page load clean, does it scroll sideways, is its control in
// view and big enough to tap, and does a finger visibly change the frame. Read-only: it writes
// nothing in the catalog.
//   node tools/phoneprobe.mjs <port> <count|@ids-file> --out <file.jsonl> [--seed n] [--shots <dir>]
// A count takes a seeded random sample of the catalog; an ids file takes those rows in
// catalog order. One JSON line per row goes to the file --out names, and a summary is printed.
// With --shots, the first frame of every row is also kept at full size in that folder. Run it
// against a serving port while the gallery is up.
import fs from 'node:fs';
import path from 'node:path';
import { BROWSER_ARGS, ROOT, launchChromium, listPatterns, load, sleep } from './lib.mjs';

const args = process.argv.slice(2);
const port = args[0] ?? '4199';
const want = args[1] ?? '200';
const seedAt = args.indexOf('--seed');
const seed = seedAt > 0 ? Number(args[seedAt + 1]) : 7;
const outAt = args.indexOf('--out');
if (outAt < 0 || !args[outAt + 1]) {
  console.error('node tools/phoneprobe.mjs <port> <count|@ids-file> --out <file.jsonl> [--seed n] [--shots <dir>]');
  process.exit(2);
}
const outFile = path.resolve(args[outAt + 1]);
const shotsAt = args.indexOf('--shots');
const shotsDir = shotsAt > 0 ? path.resolve(args[shotsAt + 1]) : null;
if (shotsDir) fs.mkdirSync(shotsDir, { recursive: true });
const origin = `http://127.0.0.1:${port}`;
const VIEW = { width: 390, height: 844 };
const MIN_TAP = 24; // px: below this a control is hard to hit with a finger
const MIN_CHANGE = 0.0015; // the gate's bar for "the interaction visibly changed the frame"

const all = listPatterns();
let chosen;
if (String(want).startsWith('@')) {
  const ids = new Set(fs.readFileSync(String(want).slice(1), 'utf8').split('\n').map((text) => text.trim()).filter(Boolean));
  chosen = all.filter((pattern) => ids.has(pattern.id));
} else {
  let state = seed >>> 0;
  const random = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const order = all.map((_, index) => index);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  chosen = order.slice(0, Number(want)).map((index) => all[index]);
}

const { PNG } = await load('pngjs');
const pixelmatchModule = await load('pixelmatch');
const pixelmatch = typeof pixelmatchModule === 'function' ? pixelmatchModule : pixelmatchModule.default;
const { chromium } = await load('playwright');

// Box-filter downscale by an integer factor (780×1688 becomes 97×211), so the comparison
// sees the picture and not compression noise.
const shrink = (image, factor = 8) => {
  const width = Math.floor(image.width / factor);
  const height = Math.floor(image.height / factor);
  const out = new PNG({ width, height });
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const sums = [0, 0, 0];
      for (let dy = 0; dy < factor; dy++) {
        for (let dx = 0; dx < factor; dx++) {
          const i = ((y * factor + dy) * image.width + x * factor + dx) * 4;
          sums[0] += image.data[i];
          sums[1] += image.data[i + 1];
          sums[2] += image.data[i + 2];
        }
      }
      const o = (y * width + x) * 4;
      out.data[o] = sums[0] / (factor * factor);
      out.data[o + 1] = sums[1] / (factor * factor);
      out.data[o + 2] = sums[2] / (factor * factor);
      out.data[o + 3] = 255;
    }
  }
  return out;
};
const share = (a, b, threshold = 0.12) => pixelmatch(a.data, b.data, null, a.width, a.height, { threshold }) / (a.width * a.height);
// Share of pixels that differ from the frame's most common colour, so a uniform page scores ~0.
const coverage = (image) => {
  const { data } = image;
  const buckets = new Uint32Array(4096);
  const total = data.length / 16;
  for (let i = 0; i < data.length; i += 16) buckets[((data[i] >> 4) << 8) | ((data[i + 1] >> 4) << 4) | ((data[i + 2] >> 4))]++;
  return 1 - Math.max(...buckets) / total;
};
const GSAP_IMPORT = /(?:from|import)\s*\(?["']gsap(?:\/[^"']*)?["']/;

const browser = await launchChromium(chromium, { args: BROWSER_ARGS });
const out = fs.createWriteStream(outFile, { flags: 'w' });
const tallies = { rows: 0, errors: [], sideways: [], small: [], offView: [], still: [], neededScroll: 0, byInteraction: {} };
try {
  for (const pattern of chosen) {
    const row = { id: pattern.id, category: pattern.id.split('.')[0], interaction: pattern.interaction ?? 'scroll', errors: [], probe: '' };
    const context = await browser.newContext({ viewport: VIEW, deviceScaleFactor: 2, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
    const page = await context.newPage();
    page.setDefaultTimeout(15000);
    page.on('pageerror', (error) => row.errors.push(`page error: ${String(error.message).split('\n')[0].slice(0, 160)}`));
    page.on('console', (message) => {
      if (message.type() === 'error' && !/^Failed to load resource/.test(message.text())) row.errors.push(`console error: ${message.text().split('\n')[0].slice(0, 160)}`);
    });
    page.on('response', (response) => {
      if (response.status() >= 400) row.errors.push(`request failed: ${response.status()} ${new URL(response.url()).pathname}`);
    });
    const frames = [];
    // With --shots, the first frame of every row is also kept at full size for a look by eye.
    const capture = async () => {
      const png = await page.screenshot({ type: 'png' });
      if (shotsDir && frames.length === 0) fs.writeFileSync(path.join(shotsDir, `${pattern.id}.png`), png);
      frames.push(shrink(PNG.sync.read(png)));
    };
    let interactedAt = 0;
    let lastCaptureEnd = 0;
    const interaction = pattern.interaction ?? 'scroll';
    const step = pattern.stepMs ?? pattern.settleMs ?? 650;
    const captureAt = async (offset) => {
      const target = Math.max(interactedAt + offset, lastCaptureEnd + Math.min(step, 400));
      if (target > performance.now()) await sleep(target - performance.now());
      await capture();
      lastCaptureEnd = performance.now();
    };
    // Software rendering slows a scrubbed page; wait until consecutive frames stop changing, capped.
    const settle = async () => {
      await sleep(pattern.settleMs ?? 500);
      let previous = shrink(PNG.sync.read(await page.screenshot({ type: 'png' })));
      const deadline = Date.now() + 2000;
      while (Date.now() < deadline) {
        await sleep(250);
        const next = shrink(PNG.sync.read(await page.screenshot({ type: 'png' })));
        if (share(previous, next) < 0.004) return;
        previous = next;
      }
    };
    const cdp = await context.newCDPSession(page);
    const finger = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
    // The control's box in view. A phone page is often taller than the window, so a control
    // below the fold is brought to the middle first, as a finger would scroll to it.
    const control = async () => {
      const found = await page.evaluate((selector) => {
        const element = document.querySelector(selector);
        if (!element) return null;
        const before = element.getBoundingClientRect();
        const out = before.top < 0 || before.bottom > innerHeight || before.left < 0 || before.right > innerWidth;
        if (out) element.scrollIntoView({ block: 'center', inline: 'center' });
        const r = element.getBoundingClientRect();
        return { x: r.x, y: r.y, w: r.width, h: r.height, neededScroll: out };
      }, pattern.target).catch(() => null);
      if (!found) return null;
      if (found.w === 0 || found.h === 0) return null;
      return { ...found, cx: found.x + found.w / 2, cy: found.y + found.h / 2 };
    };
    try {
      const dir = path.join(ROOT, pattern.dir);
      const usesGsap = fs.readdirSync(dir).filter((name) => name.endsWith('.js')).some((name) => GSAP_IMPORT.test(fs.readFileSync(path.join(dir, name), 'utf8')));
      if (usesGsap) {
        // The gate's patch, so a slow machine does not slow GSAP's clock under the timed captures.
        await page.route('**/vendor/gsap/gsap-core.js', async (route) => {
          try {
            const response = await route.fetch();
            await route.fulfill({ response, body: `${await response.text()}\ngsap.ticker.lagSmoothing(0);\n` });
          } catch {
            await route.continue().catch(() => {});
          }
        });
      }
      await page.goto(`${origin}/${pattern.dir}/`, { waitUntil: 'load', timeout: 45000 });
      await Promise.race([page.evaluate(() => document.fonts.ready), sleep(3000)]);
      await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(resolve)));
      const layout = await page.evaluate(() => ({ sideways: Math.max(0, document.scrollingElement.scrollWidth - innerWidth), height: document.scrollingElement.scrollHeight }));
      row.sideways = layout.sideways;
      row.pageHeight = layout.height;
      if (interaction === 'time') interactedAt = performance.now();
      await sleep(interaction === 'time' ? (pattern.firstMs ?? 250) : 700);
      const range = await page.evaluate(() => Math.max(0, document.scrollingElement.scrollHeight - innerHeight));
      if (interaction !== 'time') await settle();
      await capture();
      const timed = ['hover', 'drag', 'click', 'type'].includes(interaction);
      let box = null;
      if (timed) {
        box = await control();
        if (!box) {
          row.errors.push(`control not found or without size: ${pattern.target}`);
        } else {
          row.control = { w: Math.round(box.w), h: Math.round(box.h), x: Math.round(box.x), y: Math.round(box.y), neededScroll: box.neededScroll };
          if (box.neededScroll) tallies.neededScroll++;
        }
      }
      if (interaction === 'scroll') {
        interactedAt = performance.now();
        const stops = Array.isArray(pattern.stops) && pattern.stops.length === 3 ? pattern.stops : [0, 0.5, 1];
        for (const ratio of stops.slice(1)) {
          await page.evaluate((top) => window.scrollTo(0, top), Math.round(range * Math.min(1, Math.max(0, ratio))));
          await settle();
          await capture();
        }
      } else if (interaction === 'time') {
        const first = pattern.firstMs ?? 250;
        await captureAt(first + step);
        await captureAt(first + step * 2);
      } else if (box && interaction === 'click') {
        await page.touchscreen.tap(box.cx, box.cy);
        interactedAt = performance.now();
        await captureAt(step);
        await captureAt(step * 2);
      } else if (box && interaction === 'type') {
        // A phone shows no keyboard here; the text arrives as typed.
        await page.touchscreen.tap(box.cx, box.cy);
        interactedAt = performance.now();
        const cut = Math.ceil(pattern.text.length / 2);
        await page.keyboard.type(pattern.text.slice(0, cut), { delay: 40 });
        await captureAt(step);
        await page.keyboard.type(pattern.text.slice(cut), { delay: 40 });
        await captureAt(step * 2);
      } else if (box && interaction === 'hover') {
        // No hover on a phone: a finger is laid on the control and dragged to a second point in it.
        await finger('touchStart', box.cx, box.cy);
        interactedAt = performance.now();
        await captureAt(step);
        const x2 = box.x + box.w * 0.3;
        const y2 = box.y + box.h * 0.7;
        for (let i = 1; i <= 8; i++) await finger('touchMove', box.cx + ((x2 - box.cx) * i) / 8, box.cy + ((y2 - box.cy) * i) / 8);
        await captureAt(step * 2);
        await finger('touchEnd', x2, y2);
      } else if (box && interaction === 'drag') {
        const direction = pattern.drag ?? 'left';
        const horizontal = direction === 'left' || direction === 'right';
        const sign = direction === 'left' || direction === 'up' ? -1 : 1;
        const reach = pattern.dragPx ?? Math.max(60, Math.min(320, (horizontal ? box.w : box.h) * 0.4));
        const pointAt = (fraction) => (horizontal ? [box.cx + sign * reach * fraction, box.cy] : [box.cx, box.cy + sign * reach * fraction]);
        await finger('touchStart', box.cx, box.cy);
        interactedAt = performance.now();
        for (let i = 1; i <= 8; i++) {
          await finger('touchMove', box.cx + ((pointAt(0.5)[0] - box.cx) * i) / 8, box.cy + ((pointAt(0.5)[1] - box.cy) * i) / 8);
        }
        await captureAt(step);
        for (let i = 1; i <= 8; i++) {
          const [tx, ty] = pointAt(1);
          const [hx, hy] = pointAt(0.5);
          await finger('touchMove', hx + ((tx - hx) * i) / 8, hy + ((ty - hy) * i) / 8);
        }
        await captureAt(step * 2);
        await finger('touchEnd', ...pointAt(1));
      }
    } catch (error) {
      row.probe = String(error.message).split('\n')[0].slice(0, 200);
    }
    await context.close().catch(() => {});

    const painted = frames.map(coverage);
    const pairs = [[0, 1], [1, 2], [0, 2]].filter(([a, b]) => frames[a] && frames[b]);
    row.changed = pairs.map(([a, b]) => Number(share(frames[a], frames[b]).toFixed(4)));
    row.painted = painted.map((value) => Number(value.toFixed(3)));
    const moved = Math.max(0, ...row.changed);
    const timedRow = ['hover', 'drag', 'click', 'type'].includes(interaction);
    const controlOk = !timedRow || Boolean(row.control);
    const tappable = !timedRow || (row.control && Math.min(row.control.w, row.control.h) >= MIN_TAP);
    const inView = !timedRow || (row.control && row.control.x >= -1 && row.control.x + row.control.w <= VIEW.width + 1);
    const changes = interaction === 'none' || pattern.expectChange === false || moved >= MIN_CHANGE;
    row.ok = row.errors.length === 0 && !row.probe && row.sideways <= 1 && controlOk && tappable && inView && changes;
    tallies.rows++;
    tallies.byInteraction[interaction] ??= { rows: 0, ok: 0 };
    tallies.byInteraction[interaction].rows++;
    if (row.ok) tallies.byInteraction[interaction].ok++;
    if (row.errors.length || row.probe) tallies.errors.push(pattern.id);
    if (row.sideways > 1) tallies.sideways.push(`${pattern.id}(${row.sideways})`);
    if (timedRow && controlOk && !tappable) tallies.small.push(`${pattern.id}(${row.control.w}×${row.control.h})`);
    if (timedRow && controlOk && !inView) tallies.offView.push(pattern.id);
    if (!changes) tallies.still.push(`${pattern.id}(${(moved * 100).toFixed(3)}%)`);
    out.write(`${JSON.stringify(row)}\n`);
    console.log(`${row.ok ? 'ok  ' : 'FAIL'} ${pattern.id} ${interaction} sideways ${row.sideways} changed ${row.changed.join('/')} painted ${row.painted.join('/')}${row.control ? ` control ${row.control.w}×${row.control.h} at ${row.control.x},${row.control.y}${row.control.neededScroll ? ' (scrolled to it)' : ''}` : ''}${row.errors.length ? ` | ${row.errors[0]}` : ''}${row.probe ? ` | probe: ${row.probe}` : ''}`);
  }
} finally {
  out.end();
  await browser.close().catch(() => {});
}
const list = (ids) => (ids.length ? ids.join(' ') : 'none');
console.log(`\n== phone probe ${new Date().toISOString()}: ${tallies.rows} rows in a ${VIEW.width}×${VIEW.height} window`);
for (const [name, value] of Object.entries(tallies.byInteraction)) console.log(`${name}: ${value.ok} of ${value.rows} rows clean`);
console.log(`load errors: ${tallies.errors.length} | ${list(tallies.errors)}`);
console.log(`sideways scroll: ${tallies.sideways.length} | ${list(tallies.sideways)}`);
console.log(`control smaller than ${MIN_TAP} px: ${tallies.small.length} | ${list(tallies.small)}`);
console.log(`control wider than the window: ${tallies.offView.length} | ${list(tallies.offView)}`);
console.log(`control below the fold, scrolled to first: ${tallies.neededScroll}`);
console.log(`interaction did not visibly change the frame: ${tallies.still.length} | ${list(tallies.still)}`);
