// Does "Stop" in the gallery break a running pattern? Stop hides the live frame with
// display:none, which shrinks the pattern's viewport to 0×0 while its page is still loaded.
// For a few patterns this plays one card, stops it, plays it again and reads: errors raised
// while stopped, whether the frame still paints after the second Play, and (for a clock-driven
// pattern) whether it still moves. Read-only.
//   node /tmp/catalog-curate3/stopcheck3.mjs <port> <id> [<id>...]
import { BROWSER_ARGS, launchChromium, load, sleep } from '/Users/billyribeiro/clones/animation-catalog/tools/lib.mjs';

const [port, ...ids] = process.argv.slice(2);
const origin = `http://127.0.0.1:${port ?? 4174}`;
const { chromium } = await load('playwright');
const { PNG } = await load('pngjs');
const pixelmatchModule = await load('pixelmatch');
const pixelmatch = typeof pixelmatchModule === 'function' ? pixelmatchModule : pixelmatchModule.default;
const decode = (buffer) => PNG.sync.read(buffer);
const coverage = (image) => {
  const { data } = image;
  const buckets = new Uint32Array(4096);
  const total = data.length / 16;
  for (let i = 0; i < data.length; i += 16) buckets[((data[i] >> 4) << 8) | ((data[i + 1] >> 4) << 4) | (data[i + 2] >> 4)]++;
  return 1 - Math.max(...buckets) / total;
};
const share = (a, b) => pixelmatch(a.data, b.data, null, a.width, a.height, { threshold: 0.12 }) / (a.width * a.height);

const browser = await launchChromium(chromium, { args: BROWSER_ARGS });
try {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, serviceWorkers: 'block' });
  const page = await context.newPage();
  let errors = [];
  page.on('pageerror', (error) => errors.push(`${String(error.message).split('\n')[0].slice(0, 150)} [${(/main\.js:\d+:\d+/.exec(String(error.stack ?? '')) ?? [''])[0]}]`));
  await page.goto(`${origin}/`, { waitUntil: 'load', timeout: 45_000 });
  await page.evaluate(() => document.fonts.ready);
  for (const id of ids) {
    const [category] = id.split('.');
    await page.selectOption('#category', category);
    await page.fill('#search', id.slice(category.length + 1));
    await sleep(400);
    const card = page.locator(`article.card[data-id="${id}"]`);
    if (!(await card.count()) || await card.getAttribute('hidden') !== null) {
      console.log(`${id}: card not shown`);
      continue;
    }
    await card.scrollIntoViewIfNeeded();
    errors = [];
    await card.locator('.play').click();
    await sleep(2200);
    const frame = page.frameLocator(`article.card[data-id="${id}"] iframe`);
    const a = decode(await card.locator('.strip').screenshot({ type: 'png' }));
    await sleep(650);
    const b = decode(await card.locator('.strip').screenshot({ type: 'png' }));
    const movingBefore = share(a, b);
    const duringPlay = [...errors];
    errors = [];
    await card.locator('.play').click();
    await sleep(900);
    const whileStopped = [...errors];
    errors = [];
    await card.locator('.play').click();
    await sleep(2000);
    const c = decode(await card.locator('.strip').screenshot({ type: 'png' }));
    await sleep(650);
    const d = decode(await card.locator('.strip').screenshot({ type: 'png' }));
    const movingAfter = share(c, d);
    const afterReplay = [...errors];
    await card.locator('.play').click();
    await sleep(300);
    const inner = await page.evaluate((cardId) => {
      const element = document.querySelector(`article.card[data-id="${cardId}"] iframe`);
      return element.contentWindow ? `${element.contentWindow.innerWidth}×${element.contentWindow.innerHeight}` : 'no window';
    }, id);
    console.log(`${id}: first play coverage ${coverage(b).toFixed(3)}, moves ${(movingBefore * 100).toFixed(2)}%/650 ms; errors while playing ${duringPlay.length}${duringPlay.length ? ` (${duringPlay[0]})` : ''}; errors on Stop ${whileStopped.length}${whileStopped.length ? ` (${whileStopped[0]})` : ''}; replay coverage ${coverage(d).toFixed(3)}, moves ${(movingAfter * 100).toFixed(2)}%/650 ms; errors on replay ${afterReplay.length}${afterReplay.length ? ` (${afterReplay[0]})` : ''}; stopped frame is ${inner}`);
  }
} finally {
  await browser.close();
}
