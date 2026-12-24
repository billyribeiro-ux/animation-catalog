// Which element makes the gallery wider than a 390px screen? Lists elements whose box passes
// the right edge of the screen and that are not clipped by a scrolling ancestor. Read-only.
import { BROWSER_ARGS, launchChromium, load, sleep } from '/Users/billyribeiro/clones/animation-catalog/tools/lib.mjs';
const { chromium } = await load('playwright');
const browser = await launchChromium(chromium, { args: BROWSER_ARGS });
try {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, serviceWorkers: 'block' });
  const page = await context.newPage();
  await page.goto('http://127.0.0.1:4174/', { waitUntil: 'load', timeout: 60_000 });
  await page.evaluate(() => document.fonts.ready);
  await sleep(800);
  const info = await page.evaluate(() => {
    const describe = (node) => `${node.tagName.toLowerCase()}${node.id ? '#' + node.id : ''}${typeof node.className === 'string' && node.className ? '.' + node.className.trim().split(/\s+/).slice(0, 2).join('.') : ''}`;
    const clipped = (node) => { for (let at = node.parentElement; at && at !== document.body; at = at.parentElement) { const overflow = getComputedStyle(at).overflowX; if (overflow !== 'visible') return true; } return false; };
    const limit = document.documentElement.clientWidth;
    const out = [];
    for (const node of document.querySelectorAll('body *')) {
      if (!node.getClientRects().length || node.closest('article.card') || clipped(node)) continue;
      const rect = node.getBoundingClientRect();
      if (rect.right > limit + 1) out.push({ text: `${describe(node)} ${Math.round(rect.left)}..${Math.round(rect.right)} (${Math.round(rect.width)}px) parent ${describe(node.parentElement)} ${Math.round(node.parentElement.getBoundingClientRect().width)}px`, right: rect.right });
    }
    out.sort((a, b) => b.right - a.right);
    const header = document.querySelector('header');
    const progress = document.querySelector('.progress');
    return { scrollWidth: document.scrollingElement.scrollWidth, clientWidth: limit, headerWidth: Math.round(header.getBoundingClientRect().width), headerScrollWidth: header.scrollWidth, progressWidth: Math.round(progress.getBoundingClientRect().width), progressScrollWidth: progress.scrollWidth, progressWhiteSpace: getComputedStyle(progress).whiteSpace, worst: out.slice(0, 10).map((item) => item.text) };
  });
  console.log(JSON.stringify(info, null, 1));
} finally {
  await browser.close();
}
