// Proves the cause with a page that has nothing to do with the catalog: N bare iframes, and
// the count of those that were given a browsing context. Also proves the remedy: a strip whose
// frame is created on demand and removed afterwards works at any position.
//   node /tmp/catalog-curate3/framelimit3.mjs
import { BROWSER_ARGS, launchChromium, load } from '/Users/billyribeiro/clones/animation-catalog/tools/lib.mjs';

const { chromium } = await load('playwright');
const browser = await launchChromium(chromium, { args: BROWSER_ARGS });
try {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();
  const version = browser.version();
  for (const count of [500, 1000, 1001, 1200, 4800]) {
    await page.setContent(`<!doctype html><body>${'<div class="strip"><iframe loading="lazy"></iframe></div>'.repeat(count)}</body>`);
    const result = await page.evaluate(() => {
      const frames = [...document.querySelectorAll('iframe')];
      const withWindow = frames.map((frame, index) => (frame.contentWindow !== null && frame.contentWindow !== undefined ? index : -1)).filter((index) => index >= 0);
      return { total: frames.length, withWindow: withWindow.length, lastWithWindow: withWindow.length ? withWindow[withWindow.length - 1] : -1, contiguous: withWindow.length === withWindow[withWindow.length - 1] + 1 };
    });
    console.log(`${count} iframes in one page: ${result.withWindow} have a browsing context, the last at index ${result.lastWithWindow}, contiguous from 0: ${result.contiguous}`);
  }
  // The remedy, in its smallest form: frames created on demand at any position.
  await page.setContent(`<!doctype html><body>${'<div class="card" data-i="i"><div class="strip"></div><button class="play" onclick="play(this)">Play</button></div>'.repeat(4800).replace(/data-i="i"/g, (match, at, text) => `data-i="${text.slice(0, at).split('class="card"').length - 1}"`)}<script>
    function play(button) {
      const card = button.closest('.card');
      const frame = document.createElement('iframe');
      frame.src = 'about:blank';
      card.querySelector('.strip').appendChild(frame);
      card.classList.add('playing');
    }
  </script></body>`);
  const remedy = await page.evaluate(async () => {
    const out = [];
    for (const index of [0, 999, 1000, 2500, 4799]) {
      const card = document.querySelectorAll('.card')[index];
      card.querySelector('.play').click();
      await new Promise((resolve) => setTimeout(resolve, 50));
      const frame = card.querySelector('iframe');
      const rect = frame.getBoundingClientRect();
      out.push(`card ${index}: window ${frame.contentWindow !== null && frame.contentWindow !== undefined}, frames in page ${document.querySelectorAll('iframe').length}`);
      frame.remove();
    }
    return out;
  });
  console.log(`Chromium ${version}`);
  console.log('frames created on demand:');
  for (const line of remedy) console.log(`  ${line}`);
} finally {
  await browser.close();
}
