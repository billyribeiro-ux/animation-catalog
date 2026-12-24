// End-to-end test of the gallery's full-size viewer in a real browser: a pattern listed in
// card-size.json shows "Play full size", opens a frame whose viewport is exactly 1280×720,
// scaled to fit the window; the pattern paints and moves there, answers the pointer through
// the scaled frame; Close, Escape and a click beside the frame close it and remove the frame;
// focus comes back to the button; the window can be resized while open; cards that run at
// card size still play in their card. Read-only.
//   node /tmp/catalog-curate3/viewer3.mjs <port>
import { BROWSER_ARGS, launchChromium, load, sleep } from '/Users/billyribeiro/clones/animation-catalog/tools/lib.mjs';

const port = process.argv[2] ?? '4174';
const origin = `http://127.0.0.1:${port}`;
const { chromium } = await load('playwright');
const { PNG } = await load('pngjs');
const pixelmatchModule = await load('pixelmatch');
const pixelmatch = typeof pixelmatchModule === 'function' ? pixelmatchModule : pixelmatchModule.default;
const coverage = (image) => {
  const { data } = image;
  const buckets = new Uint32Array(4096);
  const total = data.length / 16;
  for (let i = 0; i < data.length; i += 16) buckets[((data[i] >> 4) << 8) | ((data[i + 1] >> 4) << 4) | (data[i + 2] >> 4)]++;
  return 1 - Math.max(...buckets) / total;
};
const share = (a, b) => pixelmatch(a.data, b.data, null, a.width, a.height, { threshold: 0.12 }) / (a.width * a.height);
const browser = await launchChromium(chromium, { args: BROWSER_ARGS });
const problems = [];
const check = (label, ok, detail = '') => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${label}${detail ? `: ${detail}` : ''}`);
  if (!ok) problems.push(label);
};
try {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, serviceWorkers: 'block' });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(String(error.message).split('\n')[0].slice(0, 160)));
  await page.goto(`${origin}/`, { waitUntil: 'load', timeout: 45_000 });
  await page.evaluate(() => document.fonts.ready);
  const listed = JSON.parse(await (await fetch(`${origin}/card-size.json`)).text()).failures;
  check('card-size.json is served with the patterns to play at full size', Array.isArray(listed) && listed.length > 0, `${listed.length} listed`);
  const marked = await page.evaluate((ids) => ids.map((id) => { const card = document.querySelector(`article.card[data-id="${id}"]`); return card ? card.dataset.live === 'full' && card.querySelector('.play').textContent === 'Play full size' : null; }), listed.slice(0, 200));
  check('every listed card is marked and its button says "Play full size"', marked.every((value) => value === true), `${marked.filter((value) => value === true).length} of ${marked.length} checked`);
  const unmarked = await page.evaluate(() => [...document.querySelectorAll('article.card:not([data-live="full"]) .play')].slice(0, 4800).every((button) => button.textContent === 'Play live'));
  check('every other card still says "Play live"', unmarked);

  const open = async (id) => {
    await page.selectOption('#category', id.slice(0, id.indexOf('.')));
    await page.fill('#search', id.slice(id.indexOf('.') + 1));
    await sleep(400);
    const card = page.locator(`article.card[data-id="${id}"]`);
    await card.scrollIntoViewIfNeeded();
    await card.locator('.play').click();
  };
  const state = () => page.evaluate(() => {
    const viewer = document.getElementById('viewer');
    const frame = viewer.querySelector('iframe');
    const rect = frame ? frame.getBoundingClientRect() : null;
    return {
      hidden: viewer.hidden,
      frames: viewer.querySelectorAll('iframe').length,
      name: document.getElementById('viewer-name').textContent,
      src: frame?.getAttribute('src') ?? '',
      box: rect ? `${Math.round(rect.left)},${Math.round(rect.top)} ${Math.round(rect.width)}×${Math.round(rect.height)}` : '',
      inside: `${window.innerWidth}×${window.innerHeight}`,
      scrollLocked: getComputedStyle(document.body).overflow === 'hidden',
      focused: document.activeElement?.id ?? document.activeElement?.className ?? '',
      open: document.getElementById('viewer-open').getAttribute('href'),
    };
  });
  const frameOf = (path) => page.frames().find((frame) => frame.url().includes(path));
  const shot = () => page.locator('#viewer-stage iframe').screenshot({ type: 'png' });

  const id = 'canvas.ant-tunnel-burrow-network';
  const path = `/patterns/${id.replace('.', '/')}/`;
  await open(id);
  await sleep(2600);
  const first = await state();
  const frame = frameOf(path);
  const inner = frame ? await frame.evaluate(() => ({ viewport: `${innerWidth}×${innerHeight}`, canvas: [...document.querySelectorAll('canvas')].map((canvas) => `${canvas.clientWidth}×${canvas.clientHeight}`) })) : null;
  const a = PNG.sync.read(await shot());
  await sleep(700);
  const b = PNG.sync.read(await shot());
  check(`"Play full size" opens the viewer for ${id}`, !first.hidden && first.frames === 1 && first.src === path && first.name === id && first.open === path, `name ${first.name}, src ${first.src}, frames ${first.frames}`);
  check('the frame is 1280×720 inside, whatever its size on screen', inner?.viewport === '1280×720', `viewport ${inner?.viewport}, canvases ${inner?.canvas.join(' ')}`);
  const [x, y, w, h] = first.box.match(/-?\d+/g).map(Number);
  check('the picture is scaled to fit the window', w > 600 && h > 300 && w / h > 1.77 && w / h < 1.78 && x >= 0 && y >= 0 && x + w <= 1280 && y + h <= 800, `on screen ${first.box} in ${first.inside}`);
  check('the pattern paints and moves at full size', coverage(b) >= 0.01 && share(a, b) > 0.002, `coverage ${coverage(b).toFixed(3)}, ${(share(a, b) * 100).toFixed(2)}% changed in 0.7 s`);
  check('the page behind does not scroll while the viewer is open and Close has the focus', first.scrollLocked && first.focused === 'viewer-close', `overflow ${first.scrollLocked ? 'hidden' : 'visible'}, focus on ${first.focused}`);
  await page.locator('#viewer-close').click();
  await sleep(300);
  const closed = await state();
  const focusBack = await page.evaluate(() => document.activeElement?.closest('.card')?.dataset.id ?? '');
  check('Close hides the viewer and removes its frame, and focus returns to the card', closed.hidden && closed.frames === 0 && !closed.scrollLocked && focusBack === id, `hidden ${closed.hidden}, frames ${closed.frames}, focus on ${focusBack}`);
  await page.locator(`article.card[data-id="${id}"] .play`).click();
  await sleep(500);
  await page.keyboard.press('Escape');
  await sleep(300);
  check('Escape closes the viewer', (await state()).hidden);
  await page.locator(`article.card[data-id="${id}"] .play`).click();
  await sleep(500);
  await page.mouse.click(8, 790);
  await sleep(300);
  check('a click beside the picture closes the viewer', (await state()).hidden);

  // The pointer reaches the pattern through the scaled frame: a hover pattern from the list.
  const hoverId = listed.find((candidate) => /dot-wave|flow-field-particles/.test(candidate)) ?? null;
  if (hoverId) {
    const hoverPath = `/patterns/${hoverId.replace('.', '/')}/`;
    await open(hoverId);
    await sleep(2200);
    const before = PNG.sync.read(await shot());
    const box = (await state()).box.match(/-?\d+/g).map(Number);
    await page.mouse.move(box[0] + box[2] * 0.5, box[1] + box[3] * 0.55, { steps: 12 });
    await sleep(900);
    const hovered = PNG.sync.read(await shot());
    await page.mouse.move(box[0] + box[2] * 0.2, box[1] + box[3] * 0.75, { steps: 10 });
    await sleep(900);
    const hovered2 = PNG.sync.read(await shot());
    check(`the pointer reaches ${hoverId} through the scaled frame`, Math.max(share(before, hovered), share(hovered, hovered2)) > 0.002, `${(share(before, hovered) * 100).toFixed(2)}% then ${(share(hovered, hovered2) * 100).toFixed(2)}% changed`);
    await page.setViewportSize({ width: 900, height: 620 });
    await sleep(500);
    const small = await state();
    const [sx, sy, sw, sh] = small.box.match(/-?\d+/g).map(Number);
    const innerAfter = await frameOf(hoverPath).evaluate(() => `${innerWidth}×${innerHeight}`);
    check('resizing the window rescales the picture and keeps the frame at 1280×720', innerAfter === '1280×720' && sw > 400 && sh > 220 && sx >= 0 && sy >= 0 && sx + sw <= 900 && sy + sh <= 620, `on screen ${small.box} in ${small.inside}, inside ${innerAfter}`);
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.keyboard.press('Escape');
    await sleep(300);
  }
  // A card that runs at card size still plays in its card.
  await page.selectOption('#category', 'canvas');
  await page.fill('#search', 'abacus-bead-arithmetic');
  await sleep(400);
  const card = page.locator('article.card[data-id="canvas.abacus-bead-arithmetic"]');
  check('a pattern that runs at card size is not listed', !listed.includes('canvas.abacus-bead-arithmetic'));
  await card.locator('.play').click();
  await sleep(2200);
  const inCard = await card.evaluate((element) => ({ playing: element.classList.contains('playing'), frames: element.querySelectorAll('iframe').length }));
  check('it still plays inside its card', inCard.playing && inCard.frames === 1 && (await state()).hidden, `playing ${inCard.playing}, frames ${inCard.frames}`);
  await card.locator('.play').click();
  check('the whole run raised no page error', errors.length === 0, errors.slice(0, 4).join(' | '));
} finally {
  await browser.close();
}
console.log(problems.length ? `${problems.length} FAILED: ${problems.join('; ')}` : 'viewer end to end: all checks passed');
process.exit(problems.length ? 1 : 0);
