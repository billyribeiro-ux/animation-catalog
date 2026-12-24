// Why does a tap on a card's Play button miss on a phone? Prints the button's box and what sits
// at its centre before the tap, twice, to see whether the page is still moving. Read-only.
import { BROWSER_ARGS, launchChromium, load, sleep } from '/Users/billyribeiro/clones/animation-catalog/tools/lib.mjs';
const { chromium } = await load('playwright');
const browser = await launchChromium(chromium, { args: BROWSER_ARGS });
try {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, serviceWorkers: 'block', isMobile: true, hasTouch: true });
  const page = await context.newPage();
  await page.goto('http://127.0.0.1:4174/', { waitUntil: 'load', timeout: 60_000 });
  await page.evaluate(() => document.fonts.ready);
  await page.selectOption('#category', 'canvas');
  await page.fill('#search', 'ant-tunnel-burrow-network');
  await sleep(600);
  const dump = (label) => page.evaluate((label) => {
    const button = document.querySelector('article.card[data-id="canvas.ant-tunnel-burrow-network"] .play');
    const rect = button.getBoundingClientRect();
    const x = rect.left + rect.width / 2; const y = rect.top + rect.height / 2;
    const at = document.elementFromPoint(x, y);
    const describe = (node) => node ? `${node.tagName.toLowerCase()}${node.className && typeof node.className === 'string' ? '.' + node.className.trim().split(/\s+/).join('.') : ''}` : 'nothing';
    return `${label}: scrollY ${Math.round(window.scrollY)} visual ${Math.round(window.visualViewport.height)} layout ${window.innerHeight} | button ${Math.round(rect.left)},${Math.round(rect.top)} ${Math.round(rect.width)}×${Math.round(rect.height)} | at its centre: ${describe(at)} | header bottom ${Math.round(document.querySelector('header').getBoundingClientRect().bottom)}`;
  }, label);
  await page.locator('article.card[data-id="canvas.ant-tunnel-burrow-network"] .play').evaluate((element) => element.scrollIntoView({ block: 'center' }));
  console.log(await dump('after scrollIntoView'));
  await sleep(700);
  console.log(await dump('0.7 s later'));
  await sleep(1500);
  console.log(await dump('2.2 s later'));
  const box = await page.locator('article.card[data-id="canvas.ant-tunnel-burrow-network"] .play').boundingBox();
  console.log('playwright boundingBox', JSON.stringify(box));
  await page.screenshot({ path: '/tmp/catalog-curate3/look/phone-card.png' });
} finally {
  await browser.close();
}
