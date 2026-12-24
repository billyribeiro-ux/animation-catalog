// Gallery "Play live" smoke test on the real index page: reach each card the way a visitor does
// (category select + search), press Play, wait, and read back whether a live frame exists, has a
// window and a loaded pattern page, how much of it is painted, and what errors were raised while
// playing, on Stop and on a second Play. A card marked data-live="full" plays at full size in the
// viewer instead of in its card: there the viewer's frame is read, and the viewer is closed with
// Escape after each play, because while it is open it covers every button on the page.
// Read-only. Results: one JSON line per card in galleryplay.jsonl.
//   node /Users/billyribeiro/clones/animation-catalog-work/catalog-curate3/galleryplay3.mjs <port> [perCategory=5] [workers=4]
import fs from 'node:fs';
import { BROWSER_ARGS, launchChromium, load, sleep } from '/Users/billyribeiro/clones/animation-catalog/tools/lib.mjs';

const [port, perArg, workersArg] = process.argv.slice(2);
const origin = `http://127.0.0.1:${port ?? 4174}`;
const per = Number(perArg ?? 5);
const workers = Number(workersArg ?? 4);
const outFile = '/Users/billyribeiro/clones/animation-catalog-work/catalog-curate3/galleryplay.jsonl';
const catalog = JSON.parse(fs.readFileSync('/Users/billyribeiro/clones/animation-catalog/catalog.json', 'utf8'));
const categories = [...new Set(catalog.map((pattern) => pattern.category))];
// Evenly spaced through each category (catalog.json is sorted by id), plus the first and last.
const sample = categories.flatMap((category) => {
  const list = catalog.filter((pattern) => pattern.category === category);
  if (per >= list.length) return list;
  const picks = new Set([0, list.length - 1]);
  for (let i = 0; i < per; i++) picks.add(Math.round((i + 0.5) * (list.length / per)));
  return [...picks].sort((a, b) => a - b).map((index) => list[index]);
});
const done = new Set(fs.existsSync(outFile) ? fs.readFileSync(outFile, 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line).id) : []);
const queue = sample.filter((pattern) => !done.has(pattern.id));
console.log(`${sample.length} cards in the sample, ${queue.length} to run`);
const { chromium } = await load('playwright');
const { PNG } = await load('pngjs');
const coverage = (image) => {
  const { data } = image;
  const buckets = new Uint32Array(4096);
  const total = data.length / 16;
  for (let i = 0; i < data.length; i += 16) buckets[((data[i] >> 4) << 8) | ((data[i + 1] >> 4) << 4) | (data[i + 2] >> 4)]++;
  return 1 - Math.max(...buckets) / total;
};
const browser = await launchChromium(chromium, { args: BROWSER_ARGS });
let ran = 0;
const run = async (list, lane) => {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, serviceWorkers: 'block' });
  const page = await context.newPage();
  let errors = [];
  page.on('pageerror', (error) => {
    const where = /main\.js:\d+:\d+/.exec(String(error.stack ?? ''))?.[0];
    errors.push(`${String(error.message).split('\n')[0].slice(0, 140)}${where ? ` (${where})` : ''}`);
  });
  let loadedAt = 0;
  for (const pattern of list) {
    if (Date.now() - loadedAt > 240_000 || !loadedAt) {
      await page.goto(`${origin}/`, { waitUntil: 'load', timeout: 60_000 });
      await page.evaluate(() => document.fonts.ready);
      loadedAt = Date.now();
    }
    const row = { id: pattern.id, category: pattern.category, interaction: pattern.interaction };
    const card = page.locator(`article.card[data-id="${pattern.id}"]`);
    errors = [];
    const viewer = page.locator('#viewer');
    const stage = page.locator('#viewer-stage');
    const paintedOf = async (target) => +((coverage(PNG.sync.read(await target.screenshot({ type: 'png' })))).toFixed(3));
    try {
      // A viewer left open by an earlier card would cover the Play button of this one.
      if (!(await page.evaluate(() => document.getElementById('viewer').hidden))) { await page.keyboard.press('Escape'); await sleep(300); }
      await page.selectOption('#category', pattern.category);
      await page.fill('#search', pattern.id.slice(pattern.category.length + 1));
      await sleep(350);
      row.shown = (await card.getAttribute('hidden')) === null;
      await card.scrollIntoViewIfNeeded();
      const before = await card.evaluate((element) => ({ box: `${Math.round(element.querySelector('.strip').getBoundingClientRect().width)}×${Math.round(element.querySelector('.strip').getBoundingClientRect().height)}`, framesBefore: element.querySelectorAll('iframe').length, full: element.dataset.live === 'full' }));
      row.mode = before.full ? 'full' : 'card';
      row.strip = before.box;
      const path = pattern.path ?? `/patterns/${pattern.id.replace('.', '/')}/`;
      const loaded = () => page.frames().some((frame) => frame.url().includes(path));
      const press = async () => { await card.locator('.play').click(); await sleep(2600); };
      const closeViewer = async () => { await page.keyboard.press('Escape'); await sleep(400); return viewer.evaluate((element) => element.hidden && element.querySelectorAll('iframe').length === 0); };
      await press();
      if (before.full) {
        const live = await viewer.evaluate((element) => {
          const frame = element.querySelector('iframe');
          const rect = frame?.getBoundingClientRect();
          return { open: !element.hidden, src: frame?.getAttribute('src') ?? null, box: rect ? `${Math.round(rect.width)}×${Math.round(rect.height)}` : null, name: document.getElementById('viewer-name').textContent };
        });
        row.live = live;
        row.frameLoaded = loaded();
        row.painted = live.open && live.box ? await paintedOf(stage) : 0;
        row.errorsPlay = [...errors];
        errors = [];
        row.stopped = await closeViewer();
        row.errorsStop = [...errors];
        errors = [];
        await press();
        row.replayLoaded = loaded();
        row.replayPainted = await paintedOf(stage);
        row.errorsReplay = [...errors];
        row.closedAfter = await closeViewer();
        row.ok = live.open && live.src === path && row.frameLoaded && row.painted >= 0.01 && row.stopped && row.replayLoaded && row.replayPainted >= 0.01 && row.closedAfter && row.errorsPlay.length === 0 && row.errorsStop.length === 0 && row.errorsReplay.length === 0;
      } else {
        const live = await card.evaluate((element) => {
          const frame = element.querySelector('.strip iframe');
          const rect = frame?.getBoundingClientRect();
          return { playing: element.classList.contains('playing'), src: frame?.getAttribute('src') ?? null, box: rect ? `${Math.round(rect.width)}×${Math.round(rect.height)}` : null, window: !!frame && frame.contentWindow !== null && frame.contentWindow !== undefined, display: frame ? getComputedStyle(frame).display : null, frames: element.querySelectorAll('iframe').length, scrollY: Math.round(window.scrollY), cardY: Math.round(element.getBoundingClientRect().top) };
        });
        row.live = live;
        row.frameLoaded = loaded();
        row.painted = await paintedOf(card.locator('.strip'));
        row.errorsPlay = [...errors];
        errors = [];
        await card.locator('.play').click();
        await sleep(900);
        row.stopped = await card.evaluate((element) => !element.classList.contains('playing') && element.querySelectorAll('iframe').length === 0);
        row.errorsStop = [...errors];
        errors = [];
        await press();
        row.replayLoaded = loaded();
        row.replayPainted = await paintedOf(card.locator('.strip'));
        row.errorsReplay = [...errors];
        await card.locator('.play').click();
        await sleep(250);
        row.ok = live.playing && live.box === row.strip && live.frames === 1 && row.frameLoaded && row.painted >= 0.01 && row.stopped && row.replayLoaded && row.replayPainted >= 0.01 && row.errorsPlay.length === 0 && row.errorsStop.length === 0 && row.errorsReplay.length === 0;
      }
    } catch (error) {
      row.ok = false;
      row.crash = String(error.message).split('\n')[0].slice(0, 200);
    }
    fs.appendFileSync(outFile, `${JSON.stringify(row)}\n`);
    ran++;
    const why = [];
    if (row.crash) why.push(`crash: ${row.crash}`);
    if (row.mode === 'full' ? !row.live?.open : !row.live?.playing) why.push('never played');
    if (row.mode === 'full' && row.live?.open && (!row.stopped || !row.closedAfter)) why.push('viewer stayed open');
    if (row.mode === 'card' && row.live && row.live.box !== row.strip) why.push(`live box ${row.live.box} (strip ${row.strip}), display ${row.live.display}, window ${row.live.window}`);
    if (!row.frameLoaded) why.push('pattern page never loaded in the frame');
    if (row.painted !== undefined && row.painted < 0.01) why.push(`blank (${row.painted})`);
    if (row.stopped === false) why.push('did not stop');
    if (row.replayLoaded === false) why.push('replay never loaded');
    for (const key of ['errorsPlay', 'errorsStop', 'errorsReplay']) if (row[key]?.length) why.push(`${key}: ${row[key][0]}`);
    console.log(`${row.ok ? 'ok  ' : 'FAIL'} ${row.mode === 'full' ? 'full ' : 'card '} ${row.id.padEnd(46)} ${why.length ? why.join(' | ') : `painted ${row.painted}, replay ${row.replayPainted}`}`);
    if (ran % 40 === 0) console.log(`-- ${ran}/${queue.length}`);
  }
  await context.close();
};
try {
  const lanes = Array.from({ length: workers }, () => []);
  queue.forEach((pattern, index) => lanes[index % workers].push(pattern));
  await Promise.all(lanes.map((list, index) => (list.length ? run(list, index) : Promise.resolve())));
} finally {
  await browser.close();
}
const rows = fs.readFileSync(outFile, 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line));
const bad = rows.filter((row) => !row.ok);
console.log(`\n${rows.length} cards run, ${bad.length} failed (${rows.filter((row) => row.mode === 'full').length} at full size)`);
const kinds = new Map();
for (const row of bad) {
  const kind = row.crash ? 'crash' : row.mode === 'full' ? (!row.live?.open ? 'viewer never opened' : !row.frameLoaded ? 'page never loaded' : (row.painted ?? 0) < 0.01 ? 'blank' : (!row.stopped || !row.closedAfter) ? 'viewer stayed open' : 'error while playing') : (row.live?.box !== row.strip ? 'live frame has no box' : !row.frameLoaded ? 'page never loaded' : (row.painted ?? 0) < 0.01 ? 'blank' : 'error while playing or stopping');
  kinds.set(kind, (kinds.get(kind) ?? 0) + 1);
}
console.log([...kinds].map(([kind, count]) => `${kind} ${count}`).join(', '));
