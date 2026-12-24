// One real-browser check of the gallery's Play as the page is today: a pattern that plays inside
// its card and one that plays at full size in the viewer. Read-only for the catalog. Prints what
// the page shows after each press, and writes two screenshots next to this file.
//   node gallerycheck3.mjs [port=4199] [inlineId] [fullId]
import { BROWSER_ARGS, launchChromium, load, sleep } from '/Users/billyribeiro/clones/animation-catalog/tools/lib.mjs';

const [portArg, inlineArg, fullArg] = process.argv.slice(2);
const OUT = '/Users/billyribeiro/clones/animation-catalog-work/catalog-curate3';
const origin = `http://127.0.0.1:${portArg ?? 4199}`;
const { chromium } = await load('playwright');
const browser = await launchChromium(chromium, { args: BROWSER_ARGS });
const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, serviceWorkers: 'block' });
const page = await context.newPage();
const errors = [];
page.on('pageerror', (error) => errors.push(String(error.message).split('\n')[0].slice(0, 160)));
await page.goto(`${origin}/`, { waitUntil: 'load', timeout: 60_000 });
await page.evaluate(() => document.fonts.ready);
const ids = await page.evaluate(() => [...document.querySelectorAll('article.card')].map((card) => ({ id: card.dataset.id, live: card.dataset.live ?? 'inline', shown: !card.hasAttribute('hidden') })));
const inline = inlineArg ?? ids.find((row) => row.live === 'inline').id;
const full = fullArg ?? ids.find((row) => row.live === 'full').id;
console.log(`cards in the document: ${ids.length}, shown: ${ids.filter((row) => row.shown).length}, full-size: ${ids.filter((row) => row.live === 'full').length}; testing ${inline} (in its card) and ${full} (full size)`);
const state = (id) => page.evaluate((id) => {
  const card = document.querySelector(`article.card[data-id="${id}"]`);
  const rect = (element) => { const box = element.getBoundingClientRect(); return `${Math.round(box.width)}×${Math.round(box.height)}`; };
  const viewer = document.getElementById('viewer');
  return {
    hidden: card.hasAttribute('hidden'), className: card.className, button: card.querySelector('.play').textContent, strip: rect(card.querySelector('.strip')),
    frames: [...card.querySelectorAll('iframe')].map((frame) => ({ className: frame.className, src: frame.getAttribute('src'), box: rect(frame), parent: frame.parentElement.className, position: getComputedStyle(frame).position })),
    viewer: { hidden: viewer.hidden, frames: [...viewer.querySelectorAll('iframe')].map((frame) => ({ src: frame.getAttribute('src'), box: rect(frame) })) },
  };
}, id);
const show = async (id) => {
  const category = id.slice(0, id.indexOf('.'));
  await page.selectOption('#category', category);
  await page.fill('#search', id.slice(category.length + 1));
  await sleep(400);
  await page.locator(`article.card[data-id="${id}"]`).scrollIntoViewIfNeeded();
};
const press = async (id) => { await page.locator(`article.card[data-id="${id}"] .play`).click({ timeout: 15_000 }); await sleep(2600); };
const step = async (label, run) => { try { await run(); } catch (error) { console.log(`${label}: FAILED ${String(error.message).split('\n')[0].slice(0, 200)}`); } };
await step('show the in-card pattern', () => show(inline));
await step('read before Play', async () => console.log('before Play:', JSON.stringify(await state(inline))));
errors.length = 0;
await step('Play in card', async () => { await press(inline); console.log('after Play, in card:', JSON.stringify(await state(inline)), 'errors', JSON.stringify(errors)); });
await step('screenshot', () => page.locator(`article.card[data-id="${inline}"] .strip`).screenshot({ path: `${OUT}/playcheck-inline.png` }));
await step('Stop', async () => { await press(inline); console.log('after Stop:', JSON.stringify(await state(inline))); });
await step('show the full-size pattern', () => show(full));
errors.length = 0;
await step('Play full size', async () => { await press(full); console.log('after Play, full size:', JSON.stringify(await state(full)), 'errors', JSON.stringify(errors)); });
await step('screenshot of the viewer', () => page.screenshot({ path: `${OUT}/playcheck-viewer.png` }));
await step('Escape closes the viewer', async () => { await page.keyboard.press('Escape'); await sleep(300); console.log('after Escape, viewer:', JSON.stringify((await state(full)).viewer)); });
await step('show the in-card pattern again', () => show(inline));
errors.length = 0;
await step('Play in card after the viewer', async () => { await press(inline); console.log('after Play again, in card:', JSON.stringify(await state(inline)), 'errors', JSON.stringify(errors)); });
await browser.close();
