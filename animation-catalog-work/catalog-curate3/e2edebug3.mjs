// Which card of the first page fails the completeness check, and why. Read-only.
import { BROWSER_ARGS, launchChromium, load, sleep } from '/Users/billyribeiro/clones/animation-catalog/tools/lib.mjs';
const { chromium } = await load('playwright');
const browser = await launchChromium(chromium, { args: BROWSER_ARGS });
try {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, serviceWorkers: 'block' });
  const page = await context.newPage();
  await page.goto('http://127.0.0.1:4174/', { waitUntil: 'load', timeout: 45_000 });
  await page.evaluate(() => document.fonts.ready);
  await sleep(700);
  const bad = await page.evaluate(() => [...document.querySelectorAll('article.card:not([hidden]")')].length);
  const rows = await page.evaluate(() => [...document.querySelectorAll('article.card:not([hidden])')].map((card) => ({ id: card.dataset.id, badge: card.querySelector('.badge').textContent, open: card.querySelector('.actions a').getAttribute('href'), path: card.dataset.path, play: card.querySelector('.play').textContent, live: card.dataset.live ?? 'card', title: card.querySelector('h2').textContent, imgs: card.querySelectorAll('.strip img').length, frames: card.querySelectorAll('iframe').length })).filter((card) => !(card.id === card.title && card.badge === 'verified' && card.open === card.path && card.play === (card.live === 'full' ? 'Play full size' : 'Play live') && card.imgs === 3 && card.frames === 0)));
  console.log(JSON.stringify(rows, null, 1).slice(0, 1500));
} finally {
  await browser.close();
}
