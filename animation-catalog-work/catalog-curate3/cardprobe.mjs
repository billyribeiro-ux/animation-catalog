// Opens one pattern page in a card-sized viewport, takes a still before its interaction and two after
// it, and prints page errors and a few facts about what is in view.
//   node cardprobe.mjs <id> <click selector> [w] [h] [port]
import fs from 'node:fs';
import { BROWSER_ARGS, load, launchChromium, sleep } from '/Users/billyribeiro/clones/animation-catalog/tools/lib.mjs';

const [id, selector, w = '391', h = '220', port = '4174'] = process.argv.slice(2);
if (!id || !selector) throw new Error('usage: node cardprobe.mjs <id> <click selector> [w] [h] [port]');
const out = 'cardprobe';
fs.mkdirSync(out, { recursive: true });
const { chromium } = await load('playwright');
const browser = await launchChromium(chromium, { args: BROWSER_ARGS });
const context = await browser.newContext({ viewport: { width: Number(w), height: Number(h) }, deviceScaleFactor: 1, serviceWorkers: 'block' });
const page = await context.newPage();
const errors = [];
page.on('pageerror', (error) => errors.push(String(error.message).slice(0, 160)));
await page.goto(`http://127.0.0.1:${port}/patterns/${id.replace('.', '/')}/`, { waitUntil: 'load' });
await sleep(1500);
const tag = `${id}-${w}x${h}`;
await page.screenshot({ path: `${out}/${tag}-0-before.png` });
try {
  await page.click(selector, { timeout: 4000, force: true });
  console.log(`clicked ${selector}`);
} catch (error) {
  console.log(`could not click ${selector}: ${String(error.message).split('\n')[0].slice(0, 120)}`);
}
await sleep(1200);
await page.screenshot({ path: `${out}/${tag}-1-mid.png` });
await sleep(1400);
await page.screenshot({ path: `${out}/${tag}-2-end.png` });
const facts = await page.evaluate(() => {
  const box = (el) => {
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)];
  };
  const stages = [...document.querySelectorAll('[class*="stage"], .page, main, section')].slice(0, 8).map((el) => `${el.tagName.toLowerCase()}.${String(el.className).split(' ').join('.')} ${JSON.stringify(box(el))} opacity ${getComputedStyle(el).opacity} vis ${getComputedStyle(el).visibility}`);
  const at = document.elementFromPoint(innerWidth / 2, innerHeight / 2);
  return { inner: [innerWidth, innerHeight], scroll: [document.documentElement.scrollWidth, document.documentElement.scrollHeight], at: at ? `${at.tagName.toLowerCase()}.${String(at.className).split(' ').join('.')}` : null, stages, text: document.body.innerText.replace(/\s+/g, ' ').slice(0, 160) };
});
console.log(JSON.stringify(facts, null, 1));
console.log(`page errors: ${errors.length ? [...new Set(errors)].join(' | ') : 'none'}`);
console.log(`stills in ${out}/${tag}-{0-before,1-mid,2-end}.png`);
await browser.close();
