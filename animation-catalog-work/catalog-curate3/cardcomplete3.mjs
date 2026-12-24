// Lists the cards on the gallery's first page that are not complete (id and title differ, the
// badge is not "verified", the Open link or the Play button is not what the other cards carry,
// fewer than three previews, or a live frame before Play). Read-only.
//   node cardcomplete3.mjs [port=4174] [pages=1]
import { BROWSER_ARGS, load, launchChromium, sleep } from '/Users/billyribeiro/clones/animation-catalog/tools/lib.mjs';

const [portArg, pagesArg] = process.argv.slice(2);
const pages = Number(pagesArg ?? 1);
const { chromium } = await load('playwright');
const browser = await launchChromium(chromium, { args: BROWSER_ARGS });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await page.goto(`http://127.0.0.1:${portArg ?? 4174}/`, { waitUntil: 'load' });
  await sleep(1500);
  const read = () => page.evaluate(() => [...document.querySelectorAll('article.card:not([hidden])')].map((card) => ({
    id: card.dataset.id,
    title: card.querySelector('h2')?.textContent,
    badge: card.querySelector('.badge')?.textContent,
    open: card.querySelector('.actions a')?.getAttribute('href'),
    play: card.querySelector('.play')?.textContent,
    imgs: card.querySelectorAll('.strip img').length,
    frames: card.querySelectorAll('iframe').length,
    info: card.querySelector('.progress')?.textContent ?? '',
  })));
  const rows = await read();
  console.log(`${rows.length} cards on the first page; the first one in full:`);
  console.log(JSON.stringify(rows[0]));
  let bad = 0;
  for (const row of rows) {
    const faults = [];
    if (row.title !== row.id) faults.push(`title "${row.title}"`);
    if (row.badge !== 'verified') faults.push(`badge "${row.badge}"`);
    if (row.open !== `/patterns/${row.id.replace('.', '/')}/`) faults.push(`open "${row.open}"`);
    if (row.play !== 'Play live') faults.push(`play "${row.play}"`);
    if (row.imgs !== 3) faults.push(`${row.imgs} previews`);
    if (row.frames !== 0) faults.push(`${row.frames} live frames`);
    if (faults.length) { bad++; console.log(`${row.id}: ${faults.join('; ')}${row.info ? ` (${row.info})` : ''}`); }
  }
  for (let index = 2; index <= pages; index++) {
    await page.click('#next');
    await sleep(400);
    const more = await read();
    for (const row of more) {
      const faults = [];
      if (row.title !== row.id) faults.push(`title "${row.title}"`);
      if (row.badge !== 'verified') faults.push(`badge "${row.badge}"`);
      if (row.open !== `/patterns/${row.id.replace('.', '/')}/`) faults.push(`open "${row.open}"`);
      if (row.imgs !== 3) faults.push(`${row.imgs} previews`);
      if (faults.length) { bad++; console.log(`page ${index} ${row.id}: ${faults.join('; ')}`); }
    }
  }
  console.log(`${bad} incomplete`);
} finally {
  await browser.close();
}
