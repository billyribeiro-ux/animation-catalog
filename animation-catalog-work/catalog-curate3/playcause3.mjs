// What makes the gallery's third "Play live" in a page fail? The same five plays are run
// under several conditions, each in its own fresh page, and every play is read back:
//   seq     as a visitor does it: category + search, Play, Stop, next card
//   reload  the same, but the index page is reloaded before every Play
//   eager   as seq, but every live frame is switched to loading="eager" right after load
//   unload  as seq, but Stop also clears the frame (src = about:blank) before it is hidden
//   pager   as a visitor pages: Next, Play on the first card of the page, Stop, Next...
//   notstop as seq, but the previous card is left playing (no Stop)
// Read-only.   node /tmp/catalog-curate3/playcause3.mjs <port> <variant>
import { BROWSER_ARGS, launchChromium, load, sleep } from '/Users/billyribeiro/clones/animation-catalog/tools/lib.mjs';

const [port, variant] = process.argv.slice(2);
const origin = `http://127.0.0.1:${port ?? 4174}`;
const { chromium } = await load('playwright');
const browser = await launchChromium(chromium, { args: BROWSER_ARGS });
const ids = ['gl.ambient-blink-lights', 'gl.raymarch-hex-tunnel', 'gl.hair-strand-lines-swirl', 'gl.star-trails-polar-clock', 'gl.wormhole', 'gl.aurora-curtain-shimmer'].filter((id) => id);
try {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, serviceWorkers: 'block' });
  const page = await context.newPage();
  const open = async () => {
    await page.goto(`${origin}/`, { waitUntil: 'load', timeout: 60_000 });
    await page.evaluate(() => document.fonts.ready);
    if (variant === 'eager') await page.evaluate(() => { for (const frame of document.querySelectorAll('iframe')) frame.loading = 'eager'; });
  };
  const read = async (id) => {
    const state = await page.evaluate((cardId) => {
      const card = document.querySelector(`article.card[data-id="${cardId}"]`);
      const frame = card.querySelector('iframe');
      const rect = frame.getBoundingClientRect();
      return { playing: card.classList.contains('playing'), box: `${Math.round(rect.width)}×${Math.round(rect.height)}`, window: frame.contentWindow !== null && frame.contentWindow !== undefined, shown: !card.hasAttribute('hidden') };
    }, id);
    const loaded = page.frames().filter((frame) => frame.url().includes(`/patterns/${id.replace('.', '/')}/`)).length;
    return `shown ${state.shown} playing ${state.playing} box ${state.box} window ${state.window} loaded ${loaded}`;
  };
  const loadedAt = Date.now();
  await open();
  for (const [index, id] of ids.entries()) {
    if (variant === 'reload' && index > 0) await open();
    const card = page.locator(`article.card[data-id="${id}"]`);
    if (variant === 'pager') {
      if (index === 0) {
        await page.selectOption('#category', 'gl');
        await sleep(300);
      } else {
        await page.locator('[data-pager-next]').first().click();
        await sleep(450);
      }
    } else {
      await page.selectOption('#category', 'gl');
      await page.fill('#search', id.slice(3));
      await sleep(350);
    }
    const target = variant === 'pager' ? page.locator('article.card:not([hidden])').first() : card;
    const targetId = variant === 'pager' ? await target.getAttribute('data-id') : id;
    await target.scrollIntoViewIfNeeded();
    await target.locator('.play').click();
    await sleep(2400);
    console.log(`${variant.padEnd(8)} play ${index + 1} ${targetId.padEnd(32)} +${Math.round((Date.now() - loadedAt) / 1000)} s  ${(await read(targetId))}`);
    if (variant !== 'notstop') {
      if (variant === 'unload') await target.evaluate((element) => { element.querySelector('iframe').src = 'about:blank'; });
      await target.locator('.play').click();
      await sleep(500);
    }
  }
} finally {
  await browser.close();
}
