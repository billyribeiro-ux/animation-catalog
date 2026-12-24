// Step through the gallery's Play live path for one card and print the live frame's state
// after every step: src, card class, whether the frame has a window, its URL, its viewport
// and how much of it is painted. Read-only.
//   node /tmp/catalog-curate3/playtrace3.mjs <port> <id>
import { BROWSER_ARGS, launchChromium, load, sleep } from '/Users/billyribeiro/clones/animation-catalog/tools/lib.mjs';

const [port, id] = process.argv.slice(2);
const origin = `http://127.0.0.1:${port ?? 4174}`;
const { chromium } = await load('playwright');
const { PNG } = await load('pngjs');
const coverage = (image) => {
  const { data } = image;
  const buckets = new Uint32Array(4096);
  const total = data.length / 16;
  for (let i = 0; i < data.length; i += 16) buckets[((data[i] >> 4) << 8) | ((data[i + 1] >> 4) << 4) | (data[i + 2] >> 4)]++;
  return 1 - Math.max(...buckets) / total;
};
const browser = await launchChromium(chromium, { args: BROWSER_ARGS });
try {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, serviceWorkers: 'block' });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(String(error.message).split('\n')[0].slice(0, 150)));
  await page.goto(`${origin}/`, { waitUntil: 'load', timeout: 45_000 });
  await page.evaluate(() => document.fonts.ready);
  const category = id.slice(0, id.indexOf('.'));
  await page.selectOption('#category', category);
  await page.fill('#search', id.slice(category.length + 1));
  await sleep(400);
  const card = page.locator(`article.card[data-id="${id}"]`);
  console.log('cards shown for the search:', await page.locator('article.card:not([hidden])').count(), 'this card hidden:', (await card.getAttribute('hidden')) === '' ? 'yes' : 'no');
  await card.scrollIntoViewIfNeeded();
  const state = async (step) => {
    const info = await page.evaluate((cardId) => {
      const element = document.querySelector(`article.card[data-id="${cardId}"]`);
      const frame = element.querySelector('iframe');
      const rect = frame.getBoundingClientRect();
      return {
        playing: element.classList.contains('playing'),
        src: frame.getAttribute('src'),
        hasWindow: frame.contentWindow !== null && frame.contentWindow !== undefined,
        rect: `${Math.round(rect.width)}×${Math.round(rect.height)}`,
        display: getComputedStyle(frame).display,
        visibility: getComputedStyle(frame).visibility,
      };
    }, id);
    const strip = card.locator('.strip');
    let paint = 'n/a';
    if (info.playing) {
      try {
        paint = coverage(PNG.sync.read(await strip.screenshot({ type: 'png' }))).toFixed(3);
      } catch (error) {
        paint = `screenshot failed: ${String(error.message).split('\n')[0]}`;
      }
    }
    const live = page.frames().filter((frame) => frame.url().includes(id.slice(category.length + 1))).map((frame) => frame.url().replace(origin, ''));
    console.log(`${step.padEnd(22)} playing ${info.playing} src ${info.src} window ${info.hasWindow} box ${info.rect} display ${info.display} paint ${paint} frames ${JSON.stringify(live)}`);
  };
  await state('before Play');
  await card.locator('.play').click();
  await sleep(2500);
  await state('after Play + 2.5 s');
  await card.locator('.play').click();
  await sleep(900);
  await state('after Stop + 0.9 s');
  await card.locator('.play').click();
  await sleep(2500);
  await state('after Play again + 2.5 s');
  await card.locator('.play').click();
  await sleep(900);
  await state('after second Stop');
  console.log('page errors:', errors.length ? errors.join(' | ') : 'none');
} finally {
  await browser.close();
}
