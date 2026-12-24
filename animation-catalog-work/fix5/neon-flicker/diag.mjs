// Diagnose: in-page state of text.neon-flicker at several sizes. Reports SplitText results,
// gsap tween counts, and captures console output with locations plus page errors.
import { BROWSER_ARGS, launchChromium, load, sleep } from '/Users/billyribeiro/clones/animation-catalog/tools/lib.mjs';

const VIEWPORTS = [
  { name: 'probe-358x201', width: 358, height: 201 },
  { name: 'phone-360x640', width: 360, height: 640 },
  { name: 'desktop-1280x720', width: 1280, height: 720 },
];

const url = process.argv[2] || 'http://127.0.0.1:4174/patterns/text/neon-flicker/index.html';

const { chromium } = await load('playwright');
const browser = await launchChromium(chromium, { args: BROWSER_ARGS });

for (const vp of VIEWPORTS) {
  const context = await browser.newContext({
    viewport: { width: vp.width, height: vp.height },
    deviceScaleFactor: 2,
  });
  const page = await context.newPage();
  const consoleMsgs = [];
  const pageErrors = [];
  page.on('console', (msg) => {
    consoleMsgs.push(`${msg.type()} @ ${msg.location().url?.split('/').pop()}:${msg.location().lineNumber} ${msg.text()}`);
  });
  page.on('pageerror', (error) => pageErrors.push(`${error.message}\n${error.stack}`));
  try {
    await page.goto(url, { waitUntil: 'load', timeout: 20000 });
  } catch (error) {
    pageErrors.push(`goto: ${error}`);
  }
  await sleep(5000);
  const state = await page.evaluate(() => {
    const signs = [...document.querySelectorAll('[data-sign]')];
    const litChars = signs.map((sign) => sign.querySelectorAll('.lit .char, .lit div').length);
    const spill = document.querySelector('.spill');
    const gsap = window.__gsapProbe?.gsap;
    const kids = gsap ? gsap.globalTimeline.getChildren(true, true, false).length : -1;
    return {
      signs: signs.length,
      litChars,
      splitClasses: signs.map((sign) => sign.className),
      spillFound: !!spill,
      spillOn: spill ? getComputedStyle(spill).opacity : null,
      mainOn: signs[0] ? getComputedStyle(signs[0]).getPropertyValue('--on') : null,
      litOpacity: signs.map((sign) => {
        const first = sign.querySelector('.lit div');
        return first ? getComputedStyle(first).opacity : 'no-chars';
      }),
      gsapChildren: kids,
      probe: window.__gsapProbe ? 'present' : 'absent',
    };
  }).catch((e) => ({ evalError: String(e) }));
  console.log(`\n=== ${vp.name} ===`);
  console.log(JSON.stringify(state, null, 1));
  for (const m of consoleMsgs) console.log('console: ' + m);
  for (const e of pageErrors) console.log('pageerror:\n' + e);
  await context.close();
}
await browser.close();
