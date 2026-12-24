// A crop of one preview frame at a larger scale, for the eye check of a detail.
//   node crop.mjs <id> <n> <x> <y> <w> <h> <scale> <out name>      writes crops/<out name>.jpg
import fs from 'node:fs';
import path from 'node:path';
import { load } from '/Users/billyribeiro/clones/animation-catalog/tools/lib.mjs';

const CATALOG = '/Users/billyribeiro/clones/animation-catalog';
const OUT = path.join(process.cwd(), 'crops');
const [id, n, x, y, w, h, scale, name] = process.argv.slice(2);
if (!id || !name) throw new Error('usage: node crop.mjs <id> <n> <x> <y> <w> <h> <scale> <out name>');
const X = Number(x), Y = Number(y), W = Number(w), H = Number(h), S = Number(scale);
const file = path.join(CATALOG, 'patterns', ...id.split('.'), `preview-${n}.jpg`);
fs.mkdirSync(OUT, { recursive: true });
const src = `data:image/jpeg;base64,${fs.readFileSync(file).toString('base64')}`;
const html = `<!doctype html><body style="margin:0;background:#111"><div style="width:${W * S}px;height:${H * S}px;overflow:hidden;position:relative"><img src="${src}" style="position:absolute;left:${-X * S}px;top:${-Y * S}px;width:${1280 * S}px;height:${720 * S}px;display:block"></div></body>`;
const { chromium } = await load('playwright');
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: W * S, height: H * S } });
await page.setContent(html);
await page.waitForFunction(() => [...document.images].every((i) => i.complete && i.naturalWidth > 0));
await page.screenshot({ path: path.join(OUT, `${name}.jpg`), type: 'jpeg', quality: 88 });
await browser.close();
console.log(`crops/${name}.jpg`);
