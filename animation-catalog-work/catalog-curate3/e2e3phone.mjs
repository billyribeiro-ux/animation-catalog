// End-to-end check of the gallery as seen on a phone: a 390×844 window at density 2. The
// index loads without errors and shows one column of cards; search and the pager work; a
// pattern that runs at card size plays inside its (small) card and raises no error; a pattern
// listed in card-size.json opens the viewer, whose frame is still 1280×720 inside and fits
// the window; Open opens the page; nothing errors. Read-only.
//   node /tmp/catalog-curate3/e2e3phone.mjs <port>
import { BROWSER_ARGS, launchChromium, load, sleep } from '/Users/billyribeiro/clones/animation-catalog/tools/lib.mjs';

const port = process.argv[2] ?? '4174';
const origin = `http://127.0.0.1:${port}`;
import fs from 'node:fs';
const { chromium } = await load('playwright');
// What the gallery should hold now: the total and the per-category count of the 5,000 round's
// state file, so that a check never carries last month's number.
const EXPECT = JSON.parse(fs.readFileSync('/Users/billyribeiro/clones/animation-catalog-work/catalog-5000/expect.json', 'utf8'));
const TOTAL = EXPECT.total;
const PER = EXPECT.perCategory;
const TOTAL_TEXT = TOTAL.toLocaleString('en-US');
const { PNG } = await load('pngjs');
const coverage = (image) => {
  const { data } = image;
  const buckets = new Uint32Array(4096);
  const total = data.length / 16;
  for (let i = 0; i < data.length; i += 16) buckets[((data[i] >> 4) << 8) | ((data[i + 1] >> 4) << 4) | (data[i + 2] >> 4)]++;
  return 1 - Math.max(...buckets) / total;
};
const browser = await launchChromium(chromium, { args: BROWSER_ARGS });
const problems = [];
const check = (label, ok, detail = '') => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${label}${detail ? `: ${detail}` : ''}`);
  if (!ok) problems.push(label);
};
try {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, serviceWorkers: 'block', isMobile: true, hasTouch: true });
  const page = await context.newPage();
  let errors = [];
  page.on('pageerror', (error) => errors.push(`pageerror ${String(error.message).split('\n')[0].slice(0, 160)}`));
  page.on('console', (message) => { if (message.type() === 'error' && !/favicon/.test(message.text())) errors.push(`console ${message.text().slice(0, 160)}`); });
  page.on('response', (response) => { if (response.status() >= 400) errors.push(`http ${response.status()} ${new URL(response.url()).pathname}`); });
  await page.goto(`${origin}/`, { waitUntil: 'load', timeout: 60_000 });
  await page.evaluate(() => document.fonts.ready);
  await sleep(900);
  const listed = JSON.parse(await (await fetch(`${origin}/card-size.json`)).text()).failures;
  const state = () => page.evaluate(() => {
    const shown = [...document.querySelectorAll('article.card:not([hidden])')];
    return {
      total: document.querySelectorAll('article.card').length,
      shown: shown.length,
      first: shown[0]?.dataset.id ?? '',
      count: document.getElementById('count').textContent.trim(),
      info: document.querySelector('[data-pager-info]')?.textContent ?? '',
      cardWidth: Math.round(shown[0]?.getBoundingClientRect().width ?? 0),
      columns: getComputedStyle(document.getElementById('grid')).gridTemplateColumns.split(' ').length,
      overflowsX: document.scrollingElement.scrollWidth > window.innerWidth + 1,
      strip: shown[0] ? `${Math.round(shown[0].querySelector('.strip').getBoundingClientRect().width)}×${Math.round(shown[0].querySelector('.strip').getBoundingClientRect().height)}` : '',
    };
  });
  const start = await state();
  check('the index loads on a phone with one column of cards and no sideways scroll', start.total === TOTAL && start.shown === 50 && start.columns === 1 && !start.overflowsX, `${start.total} cards, ${start.shown} shown in ${start.columns} column of ${start.cardWidth}px, strip ${start.strip}, sideways scroll ${start.overflowsX}, "${start.info}"`);
  await page.fill('#search', 'line-mask-reveal');
  await sleep(500);
  const found = await state();
  check('search works', found.first === 'text.line-mask-reveal' && found.shown >= 1, `${found.shown} cards, first ${found.first}`);
  await page.fill('#search', '');
  await sleep(400);
  await page.locator('[data-pager-next]').first().tap();
  await sleep(600);
  const second = await state();
  check('Next works', second.info.startsWith(`Page 2 of ${TOTAL / 50}`), `"${second.info}"`);
  await page.locator('[data-pager-prev]').first().tap();
  await sleep(500);
  // A pattern that runs at card size, in its card
  await page.selectOption('#category', 'canvas');
  await page.fill('#search', 'abacus-bead-arithmetic');
  await sleep(500);
  const card = page.locator('article.card[data-id="canvas.abacus-bead-arithmetic"]');
  errors = [];
  await card.scrollIntoViewIfNeeded();
  await card.locator('.play').tap();
  await sleep(3000);
  const live = await card.evaluate((element) => ({ playing: element.classList.contains('playing'), frames: element.querySelectorAll('iframe').length, box: `${Math.round(element.querySelector('iframe')?.getBoundingClientRect().width ?? 0)}×${Math.round(element.querySelector('iframe')?.getBoundingClientRect().height ?? 0)}` }));
  const inner = await page.frames().find((frame) => frame.url().includes('/patterns/canvas/abacus-bead-arithmetic/'))?.evaluate(() => `${innerWidth}×${innerHeight} dpr ${devicePixelRatio}`);
  const painted = coverage(PNG.sync.read(await card.locator('.strip').screenshot({ type: 'png' })));
  check('a card-size pattern plays inside its card on a phone', live.playing && live.frames === 1 && painted >= 0.01, `frame ${live.box}, inside ${inner}, coverage ${painted.toFixed(3)}`);
  check('it raises no error', errors.length === 0, errors.slice(0, 4).join(' | '));
  await card.locator('.play').tap();
  await sleep(500);
  // A pattern that plays at full size, in the viewer
  const fullId = listed.includes('canvas.ant-tunnel-burrow-network') ? 'canvas.ant-tunnel-burrow-network' : listed[0];
  errors = [];
  await page.fill('#search', fullId.slice(fullId.indexOf('.') + 1));
  if (!fullId.startsWith('canvas.')) await page.selectOption('#category', fullId.slice(0, fullId.indexOf('.')));
  await sleep(500);
  const fullCard = page.locator(`article.card[data-id="${fullId}"]`);
  await fullCard.scrollIntoViewIfNeeded();
  await fullCard.locator('.play').tap();
  await sleep(3000);
  const viewer = await page.evaluate(() => {
    const frame = document.querySelector('#viewer iframe');
    const rect = frame ? frame.getBoundingClientRect() : null;
    return { hidden: document.getElementById('viewer').hidden, box: rect ? `${Math.round(rect.left)},${Math.round(rect.top)} ${Math.round(rect.width)}×${Math.round(rect.height)}` : '', inside: `${innerWidth}×${innerHeight}`, closeVisible: document.getElementById('viewer-close').getBoundingClientRect().top >= 0 && document.getElementById('viewer-close').getBoundingClientRect().bottom <= innerHeight };
  });
  const fullInner = await page.frames().find((frame) => frame.url().includes(`/patterns/${fullId.replace('.', '/')}/`))?.evaluate(() => `${innerWidth}×${innerHeight}`);
  const [vx, vy, vw, vh] = viewer.box.match(/-?\d+/g).map(Number);
  check(`a pattern listed in card-size.json (${fullId}) opens the viewer on a phone`, !viewer.hidden && fullInner === '1280×720' && viewer.closeVisible && vx >= -1 && vy >= 0 && vx + vw <= 391 && vy + vh <= 845, `viewer hidden ${viewer.hidden}, frame inside ${fullInner}, on screen ${viewer.box} in ${viewer.inside}, Close button on screen ${viewer.closeVisible}`);
  const fullPainted = coverage(PNG.sync.read(await page.locator('#viewer-stage iframe').screenshot({ type: 'png' })));
  check('it paints', fullPainted >= 0.01, `coverage ${fullPainted.toFixed(3)}`);
  await page.locator('#viewer-close').tap();
  await sleep(500);
  check('Close closes it and nothing errored', (await page.evaluate(() => document.getElementById('viewer').hidden)) && errors.length === 0, errors.slice(0, 4).join(' | '));
  // Open
  const [popup] = await Promise.all([context.waitForEvent('page', { timeout: 15_000 }), fullCard.locator('.actions a').tap().then(() => null)]);
  await popup.waitForLoadState('load', { timeout: 30_000 });
  check('"Open" opens the pattern page', popup.url().includes(`/patterns/${fullId.replace('.', '/')}/`), popup.url().replace(origin, ''));
  await popup.close();
  check('the whole run raised no page error', errors.length === 0, errors.slice(0, 4).join(' | '));
} finally {
  await browser.close();
}
console.log(problems.length ? `${problems.length} FAILED: ${problems.join('; ')}` : 'gallery on a phone: all checks passed');
process.exit(problems.length ? 1 : 0);
