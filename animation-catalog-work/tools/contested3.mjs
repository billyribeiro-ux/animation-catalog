// Sheets for the lead's ruling on contested pairs: both verdict rounds said "same effect" but named
// opposite winners. One sheet holds three pairs as six rows of three frames (512×288 a frame): for
// each pair the first row is the first id and the second row the second id, in the order agree3.mjs
// prints them. Read-only for the catalog.
//   node contested3.mjs <category> [<category>...] [--per 3] [--unruled]
// --unruled leaves out the pairs that already have a line in rule/rulings3.txt and names the sheets
// accordingly. Prints the mapping (sheet, rows, ids) and writes rule/contested-<categories>-<n>.jpg
// next to the stage 3 work files.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { load } from '/Users/billyribeiro/clones/animation-catalog/tools/lib.mjs';

const WORK = '/Users/billyribeiro/clones/animation-catalog-work/catalog-curate3';
const J4 = path.join(WORK, 'j4');
const CATALOG = '/Users/billyribeiro/clones/animation-catalog';
const OUT = path.join(WORK, 'rule');
const args = process.argv.slice(2);
const perAt = args.indexOf('--per');
const per = perAt === -1 ? 3 : Number(args[perAt + 1]);
const unruledOnly = args.includes('--unruled');
const categories = args.filter((arg, index) => /^[a-z]+$/.test(arg) && args[index - 1] !== '--per');
if (!categories.length) throw new Error('name at least one category');
fs.mkdirSync(OUT, { recursive: true });
const PNG = (await load('pngjs')).PNG;
const W = 512;
const H = 288;
const frame = (id, column) => {
  const file = path.join(J4, 'frames', `${id.replace('.', '/')}-${column}.png`);
  if (!fs.existsSync(file)) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    execFileSync('/usr/bin/sips', ['-s', 'format', 'png', '--resampleHeightWidth', String(H), String(W), path.join(CATALOG, 'patterns', ...id.split('.'), `preview-${column}.jpg`), '--out', file], { stdio: 'ignore' });
  }
  return PNG.sync.read(fs.readFileSync(file));
};
const rulingFile = path.join(OUT, 'rulings3.txt');
const rulings = unruledOnly && fs.existsSync(rulingFile) ? fs.readFileSync(rulingFile, 'utf8') : '';
const pairs = [];
for (const category of categories) {
  const listed = execFileSync('node', [path.join(WORK, 'agree3.mjs'), '--contested', category], { encoding: 'utf8' }).split('\n').map((line) => line.trim()).filter(Boolean);
  for (const line of listed) { const [a, b] = line.split(' <> '); if (a && b && !rulings.includes(line)) pairs.push({ category, a, b }); }
}
const base = `contested-${categories.join('-')}${unruledOnly ? '-unruled' : ''}`;
let sheet = 0;
for (let at = 0; at < pairs.length; at += per) {
  const group = pairs.slice(at, at + per);
  sheet++;
  const rows = group.flatMap((pair) => [pair.a, pair.b]);
  const image = new PNG({ width: W * 3, height: H * rows.length });
  rows.forEach((id, row) => { for (let column = 0; column < 3; column++) PNG.bitblt(frame(id, column), image, 0, 0, W, H, column * W, row * H); });
  const png = path.join(OUT, `${base}-${sheet}.png`);
  fs.writeFileSync(png, PNG.sync.write(image));
  execFileSync('/usr/bin/sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '82', png, '--out', png.replace(/\.png$/, '.jpg')], { stdio: 'ignore' });
  fs.rmSync(png);
  group.forEach((pair, index) => console.log(`${base}-${sheet}.jpg  rows ${index * 2 + 1}-${index * 2 + 2}  ${pair.category}  ${pair.a}  |  ${pair.b}`));
}
console.log(`${pairs.length} contested pairs in ${sheet} sheets`);
