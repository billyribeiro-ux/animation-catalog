// Inspect the live tween tree of the pattern inside a phone-size card: for every animation in
// the global timeline, dump targets length, vars shape, durations, _initted, timeline type.
import { BROWSER_ARGS, launchChromium, load, sleep } from '/Users/billyribeiro/clones/animation-catalog/tools/lib.mjs';

const origin = process.argv[2] || 'http://127.0.0.1:4174';
const dir = 'patterns/text/neon-flicker/';

const { chromium } = await load('playwright');
const browser = await launchChromium(chromium, { args: BROWSER_ARGS });
const context = await browser.newContext({
  viewport: { width: 358, height: 201 },
  deviceScaleFactor: 2,
  serviceWorkers: 'block',
});
const page = await context.newPage();
page.on('pageerror', (error) => console.log(`pageerror: ${error.message}`));
await page.route('**/vendor/gsap/gsap-core.js', async (route) => {
  const response = await route.fetch();
  let body = await response.text();
  body += '\ngsap.ticker.lagSmoothing(0);\nwindow.__gsap = gsap;\n';
  await route.fulfill({ response, body });
});
const probeUrl = `${origin}/__cardprobe-nf-inspect.html`;
const probePage = `<!doctype html><html><head><style>html,body{margin:0;background:#808080;overflow:hidden}iframe{display:block;border:0;width:358px;height:201px}</style></head><body><iframe id="f" name="pf" title="pattern"></iframe></body></html>`;
await page.route(probeUrl, (route) => route.fulfill({ status: 200, contentType: 'text/html', body: probePage }));
await page.goto(probeUrl);
const frame = page.frame({ name: 'pf' });
const navigated = page.waitForEvent('framenavigated', (item) => item === frame, { timeout: 45_000 });
await page.evaluate((url) => {
  document.getElementById('f').src = url;
}, `${origin}/${dir}`);
await navigated;
await frame.waitForLoadState('load', { timeout: 45_000 });
await frame.evaluate(() => document.fonts.ready);

for (const at of [300, 1200, 2600]) {
  await sleep(at === 300 ? 300 : at - (at === 1200 ? 300 : 1200));
  const dump = await frame.evaluate(() => {
    const describe = (anim, depth) => {
      const out = [];
      for (const child of anim.getChildren(true, true, false)) {
        out.push({
          depth,
          type: child.duration && child.vars ? (child.getChildren ? 'timeline' : 'tween') : '?',
          dur: child.duration(),
          tDur: child.totalDuration(),
          targets: child.targets ? child.targets().length : -1,
          kfArr: Array.isArray(child.vars?.keyframes),
          kfLen: child.vars?.keyframes?.length,
          stagger: child.vars?.stagger,
          initted: child._initted,
          timelineType: typeof child.timeline,
          timelineIsObj: child.timeline && typeof child.timeline === 'object',
          start: +child._start?.toFixed(3),
          delay: child._delay,
          props: child.vars ? Object.keys(child.vars).filter((k) => !['keyframes', 'stagger', 'ease', 'delay', 'repeat', 'repeatDelay', 'onRestart'].includes(k)).join(',') : '',
          parent: child.parent?.data,
        });
        if (child.getChildren) out.push(...describe(child, depth + 1));
      }
      return out;
    };
    return describe(window.__gsap.globalTimeline, 0);
  });
  console.log(`\n--- t≈${at}ms ---`);
  for (const row of dump) {
    console.log(JSON.stringify(row));
  }
}
await browser.close();
