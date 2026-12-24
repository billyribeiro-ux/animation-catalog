// End-to-end check of the gallery in a real browser (the gate's own Chromium): the index
// loads without errors and shows one page of cards; search, the tag chips, a card's tag
// button, the category and library selects and the pager all change what is visible, read
// back from the page; "Play live" runs a pattern inside its card (and raises no error
// there), "Stop" hides it; "Open" opens the pattern page; and a pattern page runs its own
// interaction. The gallery keeps every card in the DOM and hides the rest with `hidden`, so
// "visible" below always means `article.card:not([hidden])`. Errors are collected per phase.
//   node /tmp/catalog-curate3/e2e3.mjs [port=4174]
import fs from 'node:fs';
import { BROWSER_ARGS, load, launchChromium, sleep } from '/Users/billyribeiro/clones/animation-catalog/tools/lib.mjs';

const port = process.argv[2] ?? '4174';
const origin = `http://127.0.0.1:${port}`;
const { chromium } = await load('playwright');
const { PNG } = await load('pngjs');
// What the gallery should hold now: the total and the per-category count of the 5,000 round's
// state file, so that a check never carries last month's number.
const EXPECT = JSON.parse(fs.readFileSync('/Users/billyribeiro/clones/animation-catalog-work/catalog-5000/expect.json', 'utf8'));
const TOTAL = EXPECT.total;
const PER = EXPECT.perCategory;
const TOTAL_TEXT = TOTAL.toLocaleString('en-US');
// Share of pixels that differ from the most common colour, as the gate measures it.
const coverage = (image) => {
  const { data } = image;
  const buckets = new Uint32Array(4096);
  const total = data.length / 16;
  for (let i = 0; i < data.length; i += 16) buckets[((data[i] >> 4) << 8) | ((data[i + 1] >> 4) << 4) | (data[i + 2] >> 4)]++;
  return 1 - Math.max(...buckets) / total;
};

const browser = await launchChromium(chromium, { args: BROWSER_ARGS });
const problems = [];
const notes = [];
const check = (label, ok, detail = '') => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${label}${detail ? `: ${detail}` : ''}`);
  if (!ok) problems.push(label);
};

try {
  // ---- What the server answers, over HTTP ---------------------------------------------------
  const catalogResponse = await fetch(`${origin}/catalog.json`);
  const catalog = catalogResponse.ok ? await catalogResponse.json() : [];
  check(`catalog.json is served and lists ${TOTAL_TEXT} verified patterns`, catalogResponse.status === 200 && catalog.length === TOTAL && catalog.every((pattern) => pattern.verified), `${catalogResponse.status}, ${catalog.length} entries, ${catalog.filter((pattern) => pattern.verified).length} verified`);
  const categories = new Map();
  for (const pattern of catalog) categories.set(pattern.category, (categories.get(pattern.category) ?? 0) + 1);
  check(`every category holds ${PER} patterns`, [...categories.values()].every((count) => count === PER) && categories.size === 8, [...categories].map(([name, count]) => `${name} ${count}`).join(', '));
  const readme = await fetch(`${origin}/README.md`);
  check('README.md is served', readme.status === 200 && (await readme.text()).includes(TOTAL_TEXT), String(readme.status));

  // ---- The gallery in a browser ---------------------------------------------------------------
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, serviceWorkers: 'block' });
  const page = await context.newPage();
  let errors = [];
  page.on('pageerror', (error) => errors.push(`pageerror ${String(error.message).slice(0, 160)} [${(String(error.stack).match(/http[^\s)]+/) ?? ['?'])[0].replace(origin, '')}]`));
  page.on('console', (message) => { if (message.type() === 'error' && !/favicon/.test(message.text())) errors.push(`console ${message.text().slice(0, 160)}`); });
  page.on('response', (response) => { if (response.status() >= 400) errors.push(`http ${response.status()} ${new URL(response.url()).pathname}`); });
  context.on('requestfailed', (request) => { if (!/favicon/.test(request.url())) errors.push(`requestfailed ${new URL(request.url()).pathname} ${request.failure()?.errorText ?? ''}`); });

  await page.goto(`${origin}/`, { waitUntil: 'load', timeout: 45_000 });
  await page.evaluate(() => document.fonts.ready);
  await sleep(700);

  const state = () => page.evaluate(() => {
    const shown = [...document.querySelectorAll('article.card:not([hidden])')];
    const info = document.querySelector('[data-pager-info]');
    return {
      total: document.querySelectorAll('article.card').length,
      shown: shown.length,
      first: shown[0]?.dataset.id ?? '',
      count: document.getElementById('count').textContent.trim(),
      info: info?.textContent ?? '',
      prevDisabled: document.querySelector('[data-pager-prev]').disabled,
      nextDisabled: document.querySelector('[data-pager-next]').disabled,
      searchFocused: document.activeElement?.id === 'search',
      category: document.getElementById('category').value,
      lib: document.getElementById('lib').value,
      onChip: document.querySelector('.chip.on')?.dataset.tag ?? '',
      panelOpen: document.getElementById('panel').classList.contains('open'),
      expanded: document.getElementById('more').getAttribute('aria-expanded'),
      panelChips: document.querySelectorAll('#panel .chip').length,
      progress: document.querySelector('.progress')?.textContent.replace(/\s+/g, ' ').trim() ?? '',
    };
  });
  const start = await state();
  const PAGE = 50;
  check('index loads with one page of cards out of the whole catalog', start.total === TOTAL && start.shown === PAGE && start.count === `${TOTAL} of ${TOTAL}`, `${start.total} cards in the DOM, ${start.shown} shown, header count "${start.count}"`);
  check('the pager describes the page', start.info === `Page 1 of ${TOTAL / PAGE} · showing 1–${PAGE} of ${TOTAL}` && start.prevDisabled && !start.nextDisabled, `"${start.info}", Previous disabled ${start.prevDisabled}, Next disabled ${start.nextDisabled}`);
  // The progress line counts the backlog's unbuilt ideas too, so while ideas are queued its
  // second number is the larger one: what must hold is that all 4,800 patterns are verified.
  check(`the header says all ${TOTAL_TEXT} patterns are verified`, new RegExp(`${TOTAL_TEXT} of [\\d,]+ verified`).test(start.progress), start.progress.slice(0, 80));
  const firstPage = await page.evaluate(() => {
    const cards = [...document.querySelectorAll('article.card:not([hidden])')];
    return cards.map((card) => ({
      id: card.dataset.id,
      path: card.dataset.path,
      badge: card.querySelector('.badge').textContent,
      open: card.querySelector('.actions a').getAttribute('href'),
      play: card.querySelector('.play').textContent,
      title: card.querySelector('h2').textContent,
      imgs: card.querySelectorAll('.strip img').length,
      live: card.querySelector('iframe') !== null,
      iframeVisible: card.querySelector('iframe') ? card.querySelector('iframe').getClientRects().length > 0 : false,
      frames: card.querySelectorAll('iframe').length,
      tune: card.querySelector('details') !== null,
    }));
  });
  // A pattern listed in card-size.json plays at full size in the viewer, so its button says so.
  check('every visible card is complete: id, title, verified badge, Open link, Play button, three previews, and no live frame before Play', firstPage.every((card) => card.id === card.title && card.badge === 'verified' && card.open === card.path && (card.play === 'Play live' || card.play === 'Play full size') && card.imgs === 3 && card.frames === 0), `${firstPage.length} cards read, ${firstPage.filter((card) => card.play === 'Play full size').length} of them at full size`);
  check('cards with knobs carry their Tune list, cards without knobs do not', firstPage.every((card) => card.tune === (catalog.find((pattern) => pattern.id === card.id)?.knobs.length > 0)), `${firstPage.filter((card) => card.tune).length} of ${firstPage.length} cards have knobs`);
  // The preview images are lazy: each loads as its card comes near the viewport.
  const imageChecks = [];
  for (const position of [0, 4, 19, 49]) {
    const target = page.locator('article.card:not([hidden])').nth(position);
    await target.scrollIntoViewIfNeeded();
    await sleep(900);
    imageChecks.push(await target.evaluate((element) => [...element.querySelectorAll('.strip img')].filter((img) => img.complete && img.naturalWidth > 0).length));
  }
  check('the preview images of cards load as the cards come into view', imageChecks.every((count) => count === 3), `cards 1, 5, 20, 50: ${imageChecks.join(', ')} of 3 images loaded`);
  await page.evaluate(() => window.scrollTo(0, 0));
  check('the index loads with no page errors, console errors or failed requests', errors.length === 0, errors.slice(0, 6).join(' | '));

  // search
  await page.fill('#search', 'line-mask-reveal');
  await sleep(500);
  const searched = await state();
  const searchText = await page.evaluate(() => [...document.querySelectorAll('article.card:not([hidden])')].every((card) => card.dataset.text.includes('line-mask-reveal')));
  check('search keeps only matching cards and puts the named pattern first', searchText && searched.first === 'text.line-mask-reveal' && searched.count === `${searched.shown} of ${TOTAL}` && /^Page 1 of 1 · showing 1–\d+ of \d+$/.test(searched.info), `${searched.shown} cards, first ${searched.first}, "${searched.info}"`);
  await page.fill('#search', 'zzzz-no-such-pattern');
  await sleep(400);
  const none = await state();
  check('a search with no match says so', none.shown === 0 && none.info === 'No matching patterns' && none.prevDisabled && none.nextDisabled, `"${none.info}", ${none.shown} cards`);
  await page.fill('#search', '');
  await sleep(400);
  const cleared = await state();
  check('clearing the search restores the first page', cleared.shown === PAGE && cleared.first === start.first);
  await page.locator('h1').click();
  await page.keyboard.press('/');
  check('the "/" key focuses the search box', (await state()).searchFocused);
  await page.keyboard.press('Escape');

  // pager
  await page.locator('[data-pager-next]').first().click();
  await sleep(500);
  const second = await state();
  const fiftyFirst = await page.evaluate(() => document.querySelectorAll('article.card')[50].dataset.id);
  check('Next moves to page 2', second.info === `Page 2 of ${TOTAL / PAGE} · showing 51–100 of ${TOTAL}` && second.first === fiftyFirst && second.first !== start.first && !second.prevDisabled, `"${second.info}", first ${second.first}`);
  await page.locator('[data-pager-prev]').last().click();
  await sleep(500);
  const back = await state();
  check('Previous comes back to page 1', back.info === start.info && back.first === start.first);
  await page.selectOption('#category', 'gl');
  await sleep(400);
  const gl = await state();
  const allGl = await page.evaluate(() => [...document.querySelectorAll('article.card:not([hidden])')].every((card) => card.dataset.id.startsWith('gl.')));
  check('the category select shows one category', allGl && gl.count === `${PER} of ${TOTAL}` && gl.shown === PAGE && gl.info === `Page 1 of ${PER / PAGE} · showing 1–50 of ${PER}`, `"${gl.info}", count "${gl.count}"`);
  await page.selectOption('#lib', 'three');
  await sleep(400);
  const three = await state();
  const allThree = await page.evaluate(() => [...document.querySelectorAll('article.card:not([hidden])')].every((card) => card.dataset.libs.split('|').includes('three')));
  const threeTotal = catalog.filter((pattern) => pattern.category === 'gl' && pattern.libs.includes('three')).length;
  check('the library select narrows within the category', allThree && three.count === `${threeTotal} of ${TOTAL}` && three.shown === Math.min(PAGE, threeTotal), `"${three.info}", ${threeTotal} gl patterns use three`);
  await page.selectOption('#category', '');
  await page.selectOption('#lib', '');
  await sleep(400);
  const reset = await state();
  check('resetting both selects shows the whole catalog again', reset.shown === PAGE && reset.count === `${TOTAL} of ${TOTAL}` && reset.info === start.info);
  await page.locator('.pcat[data-category="pointer"]').click();
  await sleep(400);
  const pcat = await state();
  const allPointer = await page.evaluate(() => [...document.querySelectorAll('article.card:not([hidden])')].every((card) => card.dataset.id.startsWith('pointer.')));
  check('a category link in the progress line selects that category', allPointer && pcat.category === 'pointer' && pcat.count === `${PER} of ${TOTAL}`, `select "${pcat.category}", count "${pcat.count}"`);
  await page.selectOption('#category', '');
  await sleep(300);

  // tags
  const chip = page.locator('#rail .chip').first();
  const tag = (await chip.getAttribute('data-tag')) ?? '';
  await chip.click();
  await sleep(500);
  const tagged = await state();
  const taggedOk = await page.evaluate((value) => [...document.querySelectorAll('article.card:not([hidden])')].every((card) => card.dataset.tags.split('|').includes(value)), tag);
  const tagTotal = catalog.filter((pattern) => pattern.tags.includes(tag)).length;
  check('a tag chip keeps only cards with that tag and marks itself on', taggedOk && tagged.shown === Math.min(PAGE, tagTotal) && tagged.count === `${tagTotal} of ${TOTAL}` && tagged.onChip === tag, `tag "${tag}", ${tagTotal} cards, "${tagged.info}"`);
  await page.locator('#rail .chip.on').click();
  await sleep(400);
  check('clicking the chip again switches the filter off', (await state()).shown === PAGE && (await state()).onChip === '');
  const cardTag = (await page.locator('article.card:not([hidden]) .tag').first().getAttribute('data-tag')) ?? '';
  await page.locator('article.card:not([hidden]) .tag').first().click();
  await sleep(500);
  const byCard = await state();
  const cardTagTotal = catalog.filter((pattern) => pattern.tags.includes(cardTag)).length;
  check('a tag button on a card filters by that tag', byCard.onChip === cardTag && byCard.count === `${cardTagTotal} of ${TOTAL}` && byCard.shown === Math.min(PAGE, cardTagTotal), `tag "${cardTag}", "${byCard.info}"`);
  await page.locator('#rail .chip.on').click();
  await sleep(300);
  await page.locator('#more').click();
  const opened = await state();
  const distinctTags = new Set(catalog.flatMap((pattern) => pattern.tags)).size;
  check('"All tags" opens the panel with every tag', opened.panelOpen && opened.expanded === 'true' && opened.panelChips === distinctTags, `${opened.panelChips} chips for ${distinctTags} tags`);
  const popular = await page.evaluate(() => [...document.querySelectorAll('#rail .chip')].map((chip) => chip.dataset.tag));
  const rare = await page.evaluate((list) => { const chips = [...document.querySelectorAll('#panel .chip')]; return (chips.find((chip) => !list.includes(chip.dataset.tag)) ?? chips[chips.length - 1]).dataset.tag; }, popular);
  await page.locator(`#panel .chip[data-tag="${rare}"]`).click();
  await sleep(500);
  const rared = await state();
  const rareTotal = catalog.filter((pattern) => pattern.tags.includes(rare)).length;
  check('a chip in the panel filters, even when the tag is not in the rail, and the panel closes', rared.onChip === rare && rared.count === `${rareTotal} of ${TOTAL}` && rared.shown === rareTotal && !rared.panelOpen, `tag "${rare}", ${rareTotal} cards, panel open ${rared.panelOpen}`);
  await page.locator('#rail .chip.on').click();
  await sleep(300);
  await page.locator('#more').click();
  await page.keyboard.press('Escape');
  check('Escape closes the tag panel', !(await state()).panelOpen);
  const final = await state();
  check('the gallery is back to the whole catalog', final.shown === PAGE && final.first === start.first && final.count === `${TOTAL} of ${TOTAL}` && final.prevDisabled && !final.nextDisabled && final.info === start.info, `shown ${final.shown}, first ${final.first}, count "${final.count}", "${final.info}"`);
  check('filtering and paging raise no errors', errors.length === 0, errors.slice(0, 6).join(' | '));

  // Play live, in the first card of the canvas category
  await page.selectOption('#category', 'canvas');
  await sleep(500);
  const card = page.locator('article.card:not([hidden])').first();
  const cardId = await card.getAttribute('data-id');
  const path = await card.getAttribute('data-path');
  const strip = await card.locator('.strip').boundingBox();
  notes.push(`live frame in a 1280×800 viewport: ${Math.round(strip.width)}×${Math.round(strip.height)} px, pattern ${cardId}`);
  errors = [];
  await card.scrollIntoViewIfNeeded();
  await card.locator('.play').click();
  await sleep(2600);
  const playing = await card.evaluate((element) => ({ playing: element.classList.contains('playing'), text: element.querySelector('.play').textContent, frames: element.querySelectorAll('iframe').length, src: element.querySelector('iframe')?.getAttribute('src') ?? '', frameVisible: element.querySelector('iframe') ? element.querySelector('iframe').getClientRects().length > 0 : false, imagesHidden: getComputedStyle(element.querySelector('.strip img')).display === 'none' }));
  const frame = page.frames().find((item) => item.url().includes(path));
  const frameState = frame ? await frame.evaluate(() => ({ ready: document.readyState, children: document.body?.children.length ?? 0, width: window.innerWidth, height: window.innerHeight, title: document.title })) : null;
  const shot = PNG.sync.read(await card.locator('.strip').screenshot({ type: 'png' }));
  const painted = coverage(shot);
  const playErrors = [...errors];
  check('Play live starts the pattern inside its card', playing.playing && playing.text === 'Stop' && playing.frames === 1 && playing.src === path && playing.frameVisible && playing.imagesHidden, `src ${playing.src}, button "${playing.text}"`);
  check('the live frame loads the pattern page at the size of the card', !!frameState && frameState.ready === 'complete' && frameState.children > 0 && frameState.width === Math.round(strip.width) && frameState.height === Math.round(strip.height), frameState ? `${frameState.title}: ${frameState.width}×${frameState.height}, ${frameState.children} body children` : 'frame not found');
  check('the live frame paints', painted >= 0.01, `coverage ${painted.toFixed(3)}`);
  check(`the live frame of ${cardId} raises no error`, playErrors.length === 0, playErrors.slice(0, 4).join(' | '));
  await card.locator('.play').click();
  await sleep(600);
  const stopped = await card.evaluate((element) => ({ playing: element.classList.contains('playing'), text: element.querySelector('.play').textContent, frames: element.querySelectorAll('iframe').length, imageBack: getComputedStyle(element.querySelector('.strip img')).display !== 'none' }));
  check('Stop removes the live frame and brings the preview back', !stopped.playing && stopped.text === 'Play live' && stopped.frames === 0 && stopped.imageBack, `button "${stopped.text}", frames left ${stopped.frames}`);
  check('Stop raises no error', errors.length === 0, errors.slice(0, 4).join(' | '));
  await card.locator('.play').click();
  await sleep(2400);
  const again = await card.evaluate((element) => ({ playing: element.classList.contains('playing'), frames: element.querySelectorAll('iframe').length, src: element.querySelector('iframe')?.getAttribute('src') ?? '' }));
  const frameAgain = page.frames().find((item) => item.url().includes(path));
  const againPainted = coverage(PNG.sync.read(await card.locator('.strip').screenshot({ type: 'png' })));
  check('Play again makes a new live frame that loads and paints', again.playing && again.frames === 1 && again.src === path && !!frameAgain && againPainted >= 0.01, `coverage ${againPainted.toFixed(3)}`);
  check('replay raises no error', errors.length === 0, errors.slice(0, 4).join(' | '));
  // A card that leaves the page while playing stops by itself.
  await page.fill('#search', 'line-mask-reveal');
  await sleep(500);
  const left = await page.evaluate((cardId) => { const element = document.querySelector(`article.card[data-id="${cardId}"]`); return { hidden: element.hasAttribute('hidden'), playing: element.classList.contains('playing'), frames: element.querySelectorAll('iframe').length, text: element.querySelector('.play').textContent }; }, cardId);
  check('a card that leaves the page while playing stops and loses its frame', left.hidden && !left.playing && left.frames === 0 && left.text === 'Play live', `hidden ${left.hidden}, playing ${left.playing}, frames ${left.frames}, button "${left.text}"`);
  check('a filter change while a card plays raises no error', errors.length === 0, errors.slice(0, 4).join(' | '));
  // A card deep in the catalog: the last ui one that still plays inside its card (the rows
  // in card-size.json open the viewer instead). Both lists come from the server, so that a
  // retired pattern cannot break this check (ui.wizard-steps was retired in stage 3).
  const cardSizeResponse = await fetch(`${origin}/card-size.json`);
  const fullSizeOnly = new Set(cardSizeResponse.ok ? (await cardSizeResponse.json()).failures : []);
  const deepId = [...catalog].reverse().find((pattern) => pattern.category === 'ui' && !fullSizeOnly.has(pattern.id)).id;
  await page.fill('#search', deepId.slice(deepId.indexOf('.') + 1));
  await page.selectOption('#category', 'ui');
  await sleep(500);
  const deep = page.locator(`article.card[data-id="${deepId}"]`);
  const deepIndex = await deep.evaluate((element) => [...document.querySelectorAll('article.card')].indexOf(element));
  const deepPath = await deep.getAttribute('data-path');
  errors = [];
  await deep.scrollIntoViewIfNeeded();
  await deep.locator('.play').click();
  await sleep(2600);
  const deepState = await deep.evaluate((element) => ({ playing: element.classList.contains('playing'), frames: element.querySelectorAll('iframe').length, box: `${Math.round(element.querySelector('iframe')?.getBoundingClientRect().width ?? 0)}×${Math.round(element.querySelector('iframe')?.getBoundingClientRect().height ?? 0)}` }));
  const deepFrame = page.frames().find((item) => item.url().includes(deepPath));
  const deepPainted = coverage(PNG.sync.read(await deep.locator('.strip').screenshot({ type: 'png' })));
  check(`a card far down the catalog plays too (position ${deepIndex} of ${TOTAL})`, deepState.playing && deepState.frames === 1 && !!deepFrame && deepPainted >= 0.01, `frame ${deepState.box}, loaded ${!!deepFrame}, coverage ${deepPainted.toFixed(3)}`);
  check('it raises no error', errors.length === 0, errors.slice(0, 4).join(' | '));
  await deep.locator('.play').click();
  await sleep(300);
  const framesNow = await page.evaluate(() => document.querySelectorAll('iframe').length);
  check('with nothing playing the page holds no frame at all', framesNow === 0, `${framesNow} frames`);
  // Open, from the card that was just played
  const [popup] = await Promise.all([context.waitForEvent('page', { timeout: 15_000 }), deep.locator('.actions a').click().then(() => null)]);
  await popup.waitForLoadState('load', { timeout: 30_000 });
  const popupUrl = popup.url();
  const popupTitle = await popup.title();
  check('"Open" opens the pattern page in a new tab', popupUrl === `${origin}${deepPath}` && popupTitle.length > 0, `${popupUrl.replace(origin, '')} "${popupTitle}"`);
  await popup.close();

  // A pattern page with its own interaction, at full size
  const own = await context.newPage();
  errors = [];
  own.on('pageerror', (error) => errors.push(`pageerror ${String(error.message).slice(0, 160)}`));
  own.on('console', (message) => { if (message.type() === 'error' && !/favicon/.test(message.text())) errors.push(`console ${message.text().slice(0, 160)}`); });
  own.on('response', (response) => { if (response.status() >= 400) errors.push(`http ${response.status()} ${new URL(response.url()).pathname}`); });
  await own.goto(`${origin}/patterns/transition/lint-roller-fuzz-lift/`, { waitUntil: 'load', timeout: 45_000 });
  await own.evaluate(() => document.fonts.ready);
  await sleep(700);
  const hasButton = await own.locator('.roller-go').isVisible();
  check('a pattern page loads with its control', hasButton);
  await own.locator('.roller-go').click({ timeout: 8000 });
  await sleep(3200);
  const swapped = await own.locator('.roller-back').isVisible();
  const oldGone = !(await own.locator('.roller-go').isVisible());
  check('the pattern runs its interaction in a real browser', swapped && oldGone, `back control visible ${swapped}, forward control gone ${oldGone}`);
  await own.locator('.roller-back').click({ timeout: 8000 });
  await sleep(2600);
  const returned = await own.locator('.roller-go').isVisible();
  const backGone = !(await own.locator('.roller-back').isVisible());
  check('and the way back returns to the first state', returned && backGone, `forward control visible ${returned}, back control gone ${backGone}`);
  await own.close();
  check('the pattern page raises no error through both passes', errors.length === 0, errors.slice(0, 6).join(' | '));
} finally {
  await browser.close();
}
for (const note of notes) console.log(`note ${note}`);
console.log(problems.length ? `${problems.length} FAILED: ${problems.join('; ')}` : 'gallery end to end: all checks passed');
process.exit(problems.length ? 1 : 0);
