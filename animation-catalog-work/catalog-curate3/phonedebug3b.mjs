// How a 390×844 phone lays the gallery out: layout viewport, scale, and the elements that are
// wider than the screen. Read-only.
import { BROWSER_ARGS, launchChromium, load, sleep } from '/Users/billyribeiro/clones/animation-catalog/tools/lib.mjs';
const { chromium } = await load('playwright');
const browser = await launchChromium(chromium, { args: BROWSER_ARGS });
try {
  for (const options of [{ isMobile: true, hasTouch: true }, { isMobile: false, hasTouch: true }]) {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, serviceWorkers: 'block', ...options });
    const page = await context.newPage();
    await page.goto('http://127.0.0.1:4174/', { waitUntil: 'load', timeout: 60_000 });
    await page.evaluate(() => document.fonts.ready);
    await sleep(800);
    const info = await page.evaluate(() => {
      const describe = (node) => `${node.tagName.toLowerCase()}${node.id ? '#' + node.id : ''}${typeof node.className === 'string' && node.className ? '.' + node.className.trim().split(/\s+/).slice(0, 2).join('.') : ''}`;
      const wide = [...document.querySelectorAll('body *')].filter((node) => node.getClientRects().length && !node.closest('article.card')).map((node) => ({ node, rect: node.getBoundingClientRect() })).filter(({ rect }) => rect.width > window.visualViewport.width / window.visualViewport.scale + 1 || rect.right > window.visualViewport.width / window.visualViewport.scale + 1).sort((a, b) => b.rect.right - a.rect.right).slice(0, 8).map(({ node, rect }) => `${describe(node)} ${Math.round(rect.width)}px wide, right edge ${Math.round(rect.right)}`);
      const card = document.querySelector('article.card:not([hidden])');
      const play = card.querySelector('.play').getBoundingClientRect();
      return { innerWidth: window.innerWidth, innerHeight: window.innerHeight, clientWidth: document.documentElement.clientWidth, scale: window.visualViewport.scale, visualWidth: window.visualViewport.width, visualHeight: window.visualViewport.height, scrollWidth: document.scrollingElement.scrollWidth, mainWidth: Math.round(document.getElementById('grid').getBoundingClientRect().width), cardWidth: Math.round(card.getBoundingClientRect().width), playHeight: Math.round(play.height), playOnScreen: `${Math.round(play.width * window.visualViewport.scale)}×${Math.round(play.height * window.visualViewport.scale)}`, columns: getComputedStyle(document.getElementById('grid')).gridTemplateColumns, meta: document.querySelector('meta[name=viewport]').content, wide };
    });
    console.log(JSON.stringify(options), JSON.stringify(info, null, 1));
    await context.close();
  }
} finally {
  await browser.close();
}
