// Gives the two end-to-end gallery checks the round's expected counts (expect.json) in place of
// the hard-coded 4,800 and 600. Exact swaps: each old text must occur the stated number of times.
import fs from 'node:fs';
const C = '/Users/billyribeiro/clones/animation-catalog-work/catalog-curate3';
const BLOCK = `
// What the gallery should hold now: the total and the per-category count of the 5,000 round's
// state file, so that a check never carries last month's number.
const EXPECT = JSON.parse(fs.readFileSync('/Users/billyribeiro/clones/animation-catalog-work/catalog-5000/expect.json', 'utf8'));
const TOTAL = EXPECT.total;
const PER = EXPECT.perCategory;
const TOTAL_TEXT = TOTAL.toLocaleString('en-US');`;
const swap = (text, oldS, newS, count = 1) => {
  const hits = text.split(oldS).length - 1;
  if (hits !== count) throw new Error(`${hits} hits (wanted ${count}) for: ${oldS.slice(0, 70)}`);
  return text.split(oldS).join(newS);
};
let e = fs.readFileSync(`${C}/e2e3.mjs`, 'utf8');
e = swap(e, "import { BROWSER_ARGS, load, launchChromium, sleep } from '/Users/billyribeiro/clones/animation-catalog/tools/lib.mjs';", "import fs from 'node:fs';\nimport { BROWSER_ARGS, load, launchChromium, sleep } from '/Users/billyribeiro/clones/animation-catalog/tools/lib.mjs';");
e = swap(e, "const { PNG } = await load('pngjs');", "const { PNG } = await load('pngjs');" + BLOCK);
e = swap(e, "check('catalog.json is served and lists 4,800 verified patterns', catalogResponse.status === 200 && catalog.length === 4800 &&", 'check(`catalog.json is served and lists ${TOTAL_TEXT} verified patterns`, catalogResponse.status === 200 && catalog.length === TOTAL &&');
e = swap(e, "check('every category holds 600 patterns', [...categories.values()].every((count) => count === 600) &&", 'check(`every category holds ${PER} patterns`, [...categories.values()].every((count) => count === PER) &&');
e = swap(e, '/4,800/.test(await readme.text())', '(await readme.text()).includes(TOTAL_TEXT)');
e = swap(e, 'start.total === 4800 && start.shown === PAGE && start.count === `4800 of 4800`', 'start.total === TOTAL && start.shown === PAGE && start.count === `${TOTAL} of ${TOTAL}`');
e = swap(e, '`Page 1 of ${4800 / PAGE} · showing 1–${PAGE} of 4800`', '`Page 1 of ${TOTAL / PAGE} · showing 1–${PAGE} of ${TOTAL}`');
e = swap(e, "check('the header says all 4,800 patterns are verified', /4,800 of [\\d,]+ verified/.test(start.progress)", 'check(`the header says all ${TOTAL_TEXT} patterns are verified`, new RegExp(`${TOTAL_TEXT} of [\\\\d,]+ verified`).test(start.progress)');
e = swap(e, '`Page 2 of ${4800 / PAGE} · showing 51–100 of 4800`', '`Page 2 of ${TOTAL / PAGE} · showing 51–100 of ${TOTAL}`');
e = swap(e, "gl.count === '600 of 4800' && gl.shown === PAGE && gl.info === 'Page 1 of 12 · showing 1–50 of 600'", 'gl.count === `${PER} of ${TOTAL}` && gl.shown === PAGE && gl.info === `Page 1 of ${PER / PAGE} · showing 1–50 of ${PER}`');
e = swap(e, "reset.count === '4800 of 4800'", 'reset.count === `${TOTAL} of ${TOTAL}`');
e = swap(e, "pcat.count === '600 of 4800'", 'pcat.count === `${PER} of ${TOTAL}`');
e = swap(e, "final.count === '4800 of 4800'", 'final.count === `${TOTAL} of ${TOTAL}`');
e = swap(e, '(position ${deepIndex} of 4800)', '(position ${deepIndex} of ${TOTAL})');
e = swap(e, 'of 4800`', 'of ${TOTAL}`', 5);
fs.writeFileSync(`${C}/e2e3.mjs`, e);
let p = fs.readFileSync(`${C}/e2e3phone.mjs`, 'utf8');
if (!/^import fs from/m.test(p)) p = swap(p, "const { chromium } = await load('playwright');", "import fs from 'node:fs';\nconst { chromium } = await load('playwright');" + BLOCK);
else p = swap(p, "const { chromium } = await load('playwright');", "const { chromium } = await load('playwright');" + BLOCK);
p = swap(p, 'start.total === 4800', 'start.total === TOTAL');
p = swap(p, "second.info.startsWith('Page 2 of 96')", 'second.info.startsWith(`Page 2 of ${TOTAL / 50}`)');
fs.writeFileSync(`${C}/e2e3phone.mjs`, p);
console.log('patched: e2e3.mjs and e2e3phone.mjs read expect.json');
