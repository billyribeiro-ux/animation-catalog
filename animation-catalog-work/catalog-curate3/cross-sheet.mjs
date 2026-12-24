// A 2 x 3 sheet of two rows' three previews, one row above the other, for the cross-category eye
// check of the final pass (the pair rule tool pairs inside one category only).
//   node cross-sheet.mjs <id a> <id b> <out name>      writes cross/<out name>.jpg
import fs from 'node:fs';
import path from 'node:path';
import { load } from '/Users/billyribeiro/clones/animation-catalog/tools/lib.mjs';

const CATALOG = '/Users/billyribeiro/clones/animation-catalog';
const OUT = path.join(process.cwd(), 'cross');
const [a, b, name] = process.argv.slice(2);
if (!a || !b || !name) throw new Error('name two ids and an output name');
fs.mkdirSync(OUT, { recursive: true });
const W = 620;
const H = 349;
const GAP = 8;
const LABEL = 24;
const cell = (id, n) => {
  const file = path.join(CATALOG, 'patterns', ...id.split('.'), `preview-${n}.jpg`);
  const src = `data:image/jpeg;base64,${fs.readFileSync(file).toString('base64')}`;
  return `<div><div style="height:${LABEL}px;font:12px/1.4 monospace;color:#eee">${id} · ${n}</div><img src="${src}" style="width:${W}px;height:${H}px;display:block"></div>`;
};
const html = `<!doctype html><body style="margin:0;background:#111"><div style="display:grid;grid-template-columns:repeat(3,${W}px);gap:${GAP}px;padding:${GAP}px">${[a, b].flatMap((id) => [0, 1, 2].map((n) => cell(id, n))).join('')}</div></body>`;
const { chromium } = await load('playwright');
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 3 * W + 4 * GAP, height: 2 * (H + LABEL) + 3 * GAP } });
await page.setContent(html);
await page.waitForFunction(() => [...document.images].every((i) => i.complete && i.naturalWidth > 0));
await page.screenshot({ path: path.join(OUT, `${name}.jpg`), type: 'jpeg', quality: 82 });
await browser.close();
console.log(`cross/${name}.jpg`);
