import { BROWSER_ARGS, launchChromium, load, sleep } from '/Users/billyribeiro/clones/animation-catalog/tools/lib.mjs';
const { chromium } = await load('playwright');
const browser = await launchChromium(chromium, { args: BROWSER_ARGS });
try {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, serviceWorkers: 'block' });
  const page = await context.newPage();
  await page.goto('http://127.0.0.1:4174/', { waitUntil: 'load', timeout: 45_000 });
  await page.evaluate(() => document.fonts.ready);
  await sleep(700);
  const info = await page.evaluate(() => {
    const all = [...document.querySelectorAll('article.card')];
    const shown = all.filter((card) => !card.hasAttribute('hidden'));
    return { total: all.length, shown: shown.length, markedAll: all.filter((card) => card.dataset.live === 'full').length, markedShown: shown.filter((card) => card.dataset.live === 'full').length, firstShown: shown.slice(0, 12).map((card) => card.dataset.id + (card.dataset.live === 'full' ? '*' : '')), plays: [...new Set(shown.map((card) => card.querySelector('.play').textContent))], badges: [...new Set(shown.map((card) => card.querySelector('.badge').textContent))], framesShown: shown.reduce((sum, card) => sum + card.querySelectorAll('iframe').length, 0), imgsBad: shown.filter((card) => card.querySelectorAll('.strip img').length !== 3).map((card) => card.dataset.id), titleBad: shown.filter((card) => card.dataset.id !== card.querySelector('h2').textContent).map((card) => card.dataset.id), openBad: shown.filter((card) => card.querySelector('.actions a').getAttribute('href') !== card.dataset.path).map((card) => card.dataset.id) };
  });
  console.log(JSON.stringify(info, null, 1));
} finally {
  await browser.close();
}
