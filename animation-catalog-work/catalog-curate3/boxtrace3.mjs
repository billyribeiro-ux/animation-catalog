// Why does a card's live frame stay 0×0 after Play? Prints the box chain of the card and
// what the gallery does around the click. Read-only.
//   node /tmp/catalog-curate3/boxtrace3.mjs <port> <id>
import { BROWSER_ARGS, launchChromium, load, sleep } from '/Users/billyribeiro/clones/animation-catalog/tools/lib.mjs';

const [port, id] = process.argv.slice(2);
const origin = `http://127.0.0.1:${port ?? 4174}`;
const { chromium } = await load('playwright');
const browser = await launchChromium(chromium, { args: BROWSER_ARGS });
try {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, serviceWorkers: 'block' });
  const page = await context.newPage();
  await page.goto(`${origin}/`, { waitUntil: 'load', timeout: 45_000 });
  await page.evaluate(() => document.fonts.ready);
  const category = id.slice(0, id.indexOf('.'));
  const chain = (label) => page.evaluate(({ cardId, label }) => {
    const card = document.querySelector(`article.card[data-id="${cardId}"]`);
    const strip = card.querySelector('.strip');
    const frame = card.querySelector('iframe');
    const box = (element) => {
      const rect = element.getBoundingClientRect();
      return `${Math.round(rect.x)},${Math.round(rect.y)} ${Math.round(rect.width)}×${Math.round(rect.height)} ${getComputedStyle(element).display}`;
    };
    return `${label}: card hidden=${card.hasAttribute('hidden')} [${box(card)}] strip [${box(strip)}] iframe [${box(frame)}] loading=${frame.loading} scrollY=${Math.round(window.scrollY)} inner=${window.innerHeight}`;
  }, { cardId: id, label });
  await page.selectOption('#category', category);
  await page.fill('#search', id.slice(category.length + 1));
  await sleep(400);
  console.log(await chain('after filter'));
  const card = page.locator(`article.card[data-id="${id}"]`);
  await card.scrollIntoViewIfNeeded();
  await sleep(300);
  console.log(await chain('scrolled'));
  await card.locator('.play').click();
  await sleep(300);
  console.log(await chain('played + 0.3 s'));
  await sleep(2200);
  console.log(await chain('played + 2.5 s'));
  const frame = page.frames().find((item) => item.url().includes(`/patterns/${category}/`));
  console.log('frames:', page.frames().map((item) => item.url().replace(origin, '')).join(' , '));
  if (frame) console.log('inner viewport:', await frame.evaluate(() => `${innerWidth}×${innerHeight} ready ${document.readyState}`));
  await page.screenshot({ path: '/tmp/catalog-curate3/boxtrace.png' });
} finally {
  await browser.close();
}
