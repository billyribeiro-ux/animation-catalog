// One real-browser check of the gallery's phone rule: a pattern on the phone-sized list plays in
// the viewer while its card is phone-sized, and inside its card at the desktop size. Read-only.
// Writes phonecheck-phone.png and phonecheck-desktop.png next to this file.
//   node phonecheck3.mjs [port=4174] [id]
import fs from 'node:fs';
import { BROWSER_ARGS, launchChromium, load, sleep } from '/Users/billyribeiro/clones/animation-catalog/tools/lib.mjs';

const [portArg, idArg] = process.argv.slice(2);
const OUT = '/Users/billyribeiro/clones/animation-catalog-work/catalog-curate3';
const origin = `http://127.0.0.1:${portArg ?? 4174}`;
const id = idArg ?? JSON.parse(fs.readFileSync('/Users/billyribeiro/clones/animation-catalog/card-size.json', 'utf8')).phone.failures[0];
const { chromium } = await load('playwright');
const browser = await launchChromium(chromium, { args: BROWSER_ARGS });
const state = (page) => page.evaluate((id) => {
  const card = document.querySelector(`article.card[data-id="${id}"]`);
  const rect = (element) => { const box = element.getBoundingClientRect(); return `${Math.round(box.width)}×${Math.round(box.height)}`; };
  const viewer = document.getElementById('viewer');
  return { hidden: card.hasAttribute('hidden'), className: card.className, button: card.querySelector('.play').textContent, strip: rect(card.querySelector('.strip')), frames: card.querySelectorAll('iframe').length, viewer: { hidden: viewer.hidden, frames: viewer.querySelectorAll('iframe').length } };
}, id);
const show = (page) => page.evaluate((id) => {
  const category = id.slice(0, id.indexOf('.'));
  const select = document.getElementById('category');
  select.value = category;
  select.dispatchEvent(new Event('change'));
  const search = document.getElementById('search');
  search.value = id.slice(category.length + 1);
  search.dispatchEvent(new Event('input'));
}, id);
console.log(`pattern ${id}`);
for (const [label, viewport, deviceScaleFactor] of [['phone', { width: 390, height: 844 }, 2], ['desktop', { width: 1280, height: 800 }, 1]]) {
  const context = await browser.newContext({ viewport, deviceScaleFactor, serviceWorkers: 'block' });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(String(error.message).split('\n')[0].slice(0, 140)));
  await page.goto(`${origin}/`, { waitUntil: 'load', timeout: 60_000 });
  await page.evaluate(() => document.fonts.ready);
  await show(page);
  await sleep(400);
  const before = await state(page);
  const card = page.locator(`article.card[data-id="${id}"]`);
  await card.scrollIntoViewIfNeeded();
  await card.locator('.play').click({ timeout: 15_000 });
  await sleep(2600);
  const after = await state(page);
  console.log(`${label} ${viewport.width}×${viewport.height}: card shown ${!before.hidden}, strip ${before.strip}, button "${before.button}" -> after Play: card "${after.className}", frames in card ${after.frames}, viewer open ${!after.viewer.hidden} with ${after.viewer.frames} frame, errors ${JSON.stringify(errors)}`);
  await page.screenshot({ path: `${OUT}/phonecheck-${label}.png` });
  const closed = label === 'phone' ? await (async () => { await page.keyboard.press('Escape'); await sleep(300); return state(page); })() : await (async () => { await card.locator('.play').click({ timeout: 15_000 }); await sleep(500); return state(page); })();
  console.log(`${label}: after ${label === 'phone' ? 'Escape' : 'Stop'} -> frames in card ${closed.frames}, viewer hidden ${closed.viewer.hidden}`);
  await context.close();
}
await browser.close();
