// Gallery card proof: open http://127.0.0.1:4174/ at a phone viewport, bypass the page-local
// "phoneFull" viewer workaround in page context only (no file changes), press the card's
// Play button so the pattern runs in a card-sized iframe, and watch for errors.
import { BROWSER_ARGS, launchChromium, load, sleep } from '/Users/billyribeiro/clones/animation-catalog/tools/lib.mjs';

const { chromium } = await load('playwright');
const browser = await launchChromium(chromium, { args: BROWSER_ARGS });

for (const vp of [{ name: '390x844', width: 390, height: 844 }, { name: '360x640', width: 360, height: 640 }]) {
  const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: 2 });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
  });
  await page.goto('http://127.0.0.1:4174/', { waitUntil: 'load' });
  const cardInfo = await page.evaluate(() => {
    const card = document.querySelector('.card[data-id="text.neon-flicker"]');
    if (!card) return { found: false };
    phoneFull.delete('text.neon-flicker'); // page-context only: prove the card itself now plays
    card.hidden = false;
    const strip = card.querySelector('.strip');
    const button = card.querySelector('.play');
    button.scrollIntoView({ block: 'center' });
    return { found: true, stripWidth: Math.round(strip.getBoundingClientRect().width) };
  });
  if (!cardInfo.found) {
    console.log(`${vp.name}: card not found on the gallery page`);
    await context.close();
    continue;
  }
  await page.evaluate(() => {
    const card = document.querySelector('.card[data-id="text.neon-flicker"]');
    card.querySelector('.play').click();
  });
  await sleep(4000);
  const state = await page.evaluate(() => {
    const card = document.querySelector('.card[data-id="text.neon-flicker"]');
    const frame = card.querySelector('iframe');
    const litChars = card.querySelectorAll('iframe')?.length
      ? null
      : 0;
    return { playing: card.classList.contains('playing'), hasFrame: !!frame, litChars };
  });
  console.log(`${vp.name}: card strip ${cardInfo.stripWidth}px wide, playing=${state.playing}, iframe=${state.hasFrame}, errors=${errors.length}`);
  for (const e of errors.slice(0, 5)) console.log('  ' + e);
  await context.close();
}
await browser.close();
