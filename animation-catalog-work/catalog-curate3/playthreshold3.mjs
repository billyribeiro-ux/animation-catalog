// At what point of the catalog does "Play live" stop working, and what makes a stuck frame
// load? Part 1 walks card positions by bisection in fresh pages (category + search + Play).
// Part 2 takes one stuck card and tries, one action per fresh page, what could wake its frame.
// Read-only.   node /tmp/catalog-curate3/playthreshold3.mjs <port> [part=both]
import { BROWSER_ARGS, launchChromium, load, sleep } from '/Users/billyribeiro/clones/animation-catalog/tools/lib.mjs';

const [port, part] = process.argv.slice(2);
const origin = `http://127.0.0.1:${port ?? 4174}`;
const { chromium } = await load('playwright');
const browser = await launchChromium(chromium, { args: BROWSER_ARGS });
try {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, serviceWorkers: 'block' });
  const page = await context.newPage();
  const open = async () => {
    await page.goto(`${origin}/`, { waitUntil: 'load', timeout: 60_000 });
    await page.evaluate(() => document.fonts.ready);
  };
  const state = (id) => page.evaluate((cardId) => {
    const card = document.querySelector(`article.card[data-id="${cardId}"]`);
    const frame = card.querySelector('iframe');
    const rect = frame.getBoundingClientRect();
    return { playing: card.classList.contains('playing'), box: `${Math.round(rect.width)}×${Math.round(rect.height)}`, window: frame.contentWindow !== null && frame.contentWindow !== undefined, all: document.querySelectorAll('article.card').length, index: [...document.querySelectorAll('article.card')].indexOf(card) };
  }, id);
  const loaded = (id) => page.frames().some((frame) => frame.url().includes(`/patterns/${id.replace('.', '/')}/`));
  if (part !== '2') {
    // Cards of the image category sit at DOM indexes 1200–1799; probe positions around the suspected edge.
    await open();
    const ids = await page.evaluate(() => [...document.querySelectorAll('article.card')].map((card) => card.dataset.id));
    console.log(`cards in the index: ${ids.length}`);
    const probes = [600, 700, 800, 900, 950, 1000, 1025, 1050, 1075, 1100, 1200, 1500, 2400, 3600, 4799];
    for (const index of probes) {
      await open();
      const id = ids[index];
      const card = page.locator(`article.card[data-id="${id}"]`);
      await page.selectOption('#category', id.slice(0, id.indexOf('.')));
      await page.fill('#search', id.slice(id.indexOf('.') + 1));
      await sleep(350);
      const before = await state(id);
      await card.scrollIntoViewIfNeeded();
      await card.locator('.play').click();
      await sleep(2300);
      const after = await state(id);
      console.log(`index ${String(index).padStart(4)} ${id.padEnd(44)} before Play: window ${before.window} box ${before.box} | after: playing ${after.playing} box ${after.box} window ${after.window} loaded ${loaded(id)}`);
    }
  }
  if (part !== '1') {
    const id = 'gl.star-trails-polar-clock';
    const actions = {
      'nothing (control)': async () => {},
      'scroll the card out of view and back': async (card) => { await page.evaluate(() => window.scrollTo(0, 0)); await card.evaluate((element) => element.scrollIntoView({ block: 'end' })); await sleep(300); await card.evaluate((element) => element.scrollIntoView({ block: 'start' })); },
      'hide and show the card again': async (card) => { await card.evaluate((element) => { element.hidden = true; }); await sleep(200); await card.evaluate((element) => { element.hidden = false; }); },
      'window resize event': async () => { await page.setViewportSize({ width: 1281, height: 800 }); await sleep(200); await page.setViewportSize({ width: 1280, height: 800 }); },
      'wait 8 s before Play': async () => { await sleep(8000); },
      'hover the card first': async (card) => { await card.hover(); await sleep(300); },
      'show the frame before setting src': async (card) => { await card.evaluate((element) => { element.querySelector('iframe').style.display = 'block'; }); await sleep(500); },
      'reload the index with a hash-free fresh context': async () => { await context.close(); },
    };
    for (const [name, act] of Object.entries(actions)) {
      if (name.startsWith('reload')) continue;
      await open();
      const card = page.locator(`article.card[data-id="${id}"]`);
      await page.selectOption('#category', 'gl');
      await page.fill('#search', 'star-trails-polar-clock');
      await sleep(350);
      await card.scrollIntoViewIfNeeded();
      await act(card);
      await card.locator('.play').click();
      await sleep(2400);
      const after = await state(id);
      console.log(`${name.padEnd(42)} playing ${after.playing} box ${after.box} window ${after.window} loaded ${loaded(id)}`);
    }
  }
} finally {
  await browser.close();
}
