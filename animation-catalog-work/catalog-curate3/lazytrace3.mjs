// Which cards can "Play live" load, and what unblocks the rest? In the real gallery:
//  1. Play the first card of page 2 (reached with Next).
//  2. Play a card reached by search.
// For any live frame that stays 0×0, try, one at a time, what could unblock it: switching the
// frame to loading="eager", re-assigning its src, and hiding and showing it again. Read-only
// (the page is reloaded for nothing; nothing on disk is touched).
//   node /tmp/catalog-curate3/lazytrace3.mjs <port>
import { BROWSER_ARGS, launchChromium, load, sleep } from '/Users/billyribeiro/clones/animation-catalog/tools/lib.mjs';

const port = process.argv[2] ?? '4174';
const origin = `http://127.0.0.1:${port}`;
const { chromium } = await load('playwright');
const browser = await launchChromium(chromium, { args: BROWSER_ARGS });
try {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, serviceWorkers: 'block' });
  const page = await context.newPage();
  await page.goto(`${origin}/`, { waitUntil: 'load', timeout: 45_000 });
  await page.evaluate(() => document.fonts.ready);
  await sleep(500);
  const frameState = (id) => page.evaluate((cardId) => {
    const frame = document.querySelector(`article.card[data-id="${cardId}"] iframe`);
    const rect = frame.getBoundingClientRect();
    return { src: frame.getAttribute('src'), box: `${Math.round(rect.width)}×${Math.round(rect.height)}`, loading: frame.loading, window: frame.contentWindow !== null && frame.contentWindow !== undefined };
  }, id);
  const loaded = (id) => page.frames().some((frame) => frame.url().includes(`/patterns/${id.replace('.', '/')}/`));
  const report = async (id, how) => {
    const state = await frameState(id);
    console.log(`${how.padEnd(34)} ${id.padEnd(40)} box ${state.box.padEnd(8)} src ${state.src} loading ${state.loading} window ${state.window} frame loaded ${loaded(id)}`);
  };

  await page.locator('[data-pager-next]').first().click();
  await sleep(400);
  const page2 = await page.evaluate(() => document.querySelector('article.card:not([hidden])').dataset.id);
  await page.locator(`article.card[data-id="${page2}"] .play`).click();
  await sleep(2500);
  await report(page2, 'page 2, first card');

  const id = 'text.scramble-hover';
  await page.locator(`article.card[data-id="${page2}"] .play`).click();
  await page.selectOption('#category', 'text');
  await page.fill('#search', 'scramble-hover');
  await sleep(400);
  await page.locator(`article.card[data-id="${id}"] .play`).click();
  await sleep(2500);
  await report(id, 'search, one card shown');

  await page.evaluate((cardId) => { document.querySelector(`article.card[data-id="${cardId}"] iframe`).loading = 'eager'; }, id);
  await sleep(2000);
  await report(id, 'after loading="eager"');
  await page.evaluate((cardId) => { const frame = document.querySelector(`article.card[data-id="${cardId}"] iframe`); frame.src = frame.src; }, id);
  await sleep(2500);
  await report(id, 'after src re-assigned');
  await page.evaluate((cardId) => { const card = document.querySelector(`article.card[data-id="${cardId}"]`); card.classList.remove('playing'); }, id);
  await sleep(400);
  await page.evaluate((cardId) => { document.querySelector(`article.card[data-id="${cardId}"]`).classList.add('playing'); }, id);
  await sleep(2500);
  await report(id, 'after hide and show again');
  // A card that was never on screen: scroll far down the current page so lazy frames come near the viewport, then play.
  const fresh = await page.evaluate(() => {
    const frame = document.createElement('iframe');
    const card = document.querySelector('article.card:not([hidden])');
    const strip = card.querySelector('.strip');
    frame.src = card.dataset.path;
    frame.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;border:0';
    strip.appendChild(frame);
    return card.dataset.id;
  });
  await sleep(2500);
  console.log(`a new eager frame in the same strip: loaded ${loaded(fresh)}`);
} finally {
  await browser.close();
}
