// Pair sheets for the lead's ruling on look-alikes among new rows. Same-category pairs from
// neighbours.mjs at or above a score, where at least one id is in the given assignment files and
// neither id is on its category's retire list (cross-category repeats are not judged). One sheet
// holds three pairs as six rows of three frames (512×288 a frame): for each pair the first row is
// the new id and the second its neighbour. Read-only for the catalog.
//   node pairrule5.mjs <assignment file>[,<assignment file>...] [minScore=0.15] [wave=60]
// Prints the mapping (sheet, rows, score, ids) and writes rule/pairs5-<category>-<n>.jpg next to
// the stage 3 work files.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { load } from '/Users/billyribeiro/clones/animation-catalog/tools/lib.mjs';

const WORK = '/Users/billyribeiro/clones/animation-catalog-work/catalog-curate3';
const CATALOG = '/Users/billyribeiro/clones/animation-catalog';
const OUT = path.join(WORK, 'rule');
const [fileArg, minArg, waveArg] = process.argv.slice(2);
if (!fileArg) throw new Error('name the assignment files');
const minScore = Number(minArg ?? 0.15);
const wave = waveArg ?? '60';
const onDisk = (id) => fs.existsSync(path.join(CATALOG, 'patterns', ...id.split('.')));
const newIds = fileArg.split(',').flatMap((file) => fs.readFileSync(path.resolve(WORK, file), 'utf8').split('\n').map((line) => line.match(/^- `([a-z0-9.-]+)`/)?.[1]).filter(Boolean));
if (!newIds.length) throw new Error('no ids found in the assignment files');
const retireLists = new Map();
const isRetiring = (id) => {
  const category = id.slice(0, id.indexOf('.'));
  if (!retireLists.has(category)) {
    const file = path.join(WORK, `retire3-${category}.txt`);
    retireLists.set(category, new Set(fs.existsSync(file) ? fs.readFileSync(file, 'utf8').split('\n').map((line) => line.trim()).filter((line) => /^[a-z]+\.[a-z0-9-]+$/.test(line)) : []));
  }
  return retireLists.get(category).has(id);
};
const previews = (id) => [0, 1, 2].every((column) => fs.existsSync(path.join(CATALOG, 'patterns', ...id.split('.'), `preview-${column}.jpg`)));
const output = execFileSync('node', [path.join(WORK, 'neighbours.mjs'), wave, '0.12', '3'], { encoding: 'utf8', cwd: CATALOG });
const pairs = new Map();
const skipped = new Set();
for (const line of output.split('\n')) {
  const match = line.match(/^([a-z]+\.[a-z0-9-]+)\s+(.*)$/);
  if (!match) continue;
  const [, id, rest] = match;
  const category = id.slice(0, id.indexOf('.'));
  for (const entry of rest.split('|')) {
    const neighbour = entry.trim().match(/^(\(x\)\s*)?([a-z0-9.-]+)\s+([0-9.]+)$/);
    if (!neighbour || neighbour[1]) continue;
    const other = neighbour[2].includes('.') ? neighbour[2] : `${category}.${neighbour[2]}`;
    if (Number(neighbour[3]) < minScore || other === id) continue;
    if (!newIds.includes(id) && !newIds.includes(other)) continue;
    if (isRetiring(id) || isRetiring(other)) continue;
    // A pattern still being written has no three frames to show.
    if (!onDisk(id) || !onDisk(other) || !previews(id) || !previews(other)) { skipped.add(`${id} | ${other}`); continue; }
    const [a, b] = newIds.includes(other) && !newIds.includes(id) ? [other, id] : [id, other];
    pairs.set([a, b].sort().join(' '), { a, b, score: Number(neighbour[3]) });
  }
}
const list = [...pairs.values()].sort((x, y) => y.score - x.score);
if (!list.length) console.log('no pairs');
fs.mkdirSync(OUT, { recursive: true });
const PNG = (await load('pngjs')).PNG;
const W = 512;
const H = 288;
const scratch = fs.mkdtempSync(path.join(OUT, 'scratch-'));
// Converted from the pattern's own previews each run, so a reworked pattern never shows an old frame.
const frame = (id, column) => {
  const file = path.join(scratch, `${id.replace('.', '__')}-${column}.png`);
  execFileSync('/usr/bin/sips', ['-s', 'format', 'png', '--resampleHeightWidth', String(H), String(W), path.join(CATALOG, 'patterns', ...id.split('.'), `preview-${column}.jpg`), '--out', file], { stdio: 'ignore' });
  return PNG.sync.read(fs.readFileSync(file));
};
const tag = newIds[0].slice(0, newIds[0].indexOf('.'));
const per = 3;
let sheet = 0;
for (let at = 0; at < list.length; at += per) {
  const group = list.slice(at, at + per);
  sheet++;
  const rows = group.flatMap((pair) => [pair.a, pair.b]);
  const image = new PNG({ width: W * 3, height: H * rows.length });
  rows.forEach((id, row) => { for (let column = 0; column < 3; column++) PNG.bitblt(frame(id, column), image, 0, 0, W, H, column * W, row * H); });
  const jpg = path.join(OUT, `pairs5-${tag}-${sheet}.jpg`);
  const png = jpg.replace(/\.jpg$/, '.png');
  fs.writeFileSync(png, PNG.sync.write(image));
  execFileSync('/usr/bin/sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '82', png, '--out', jpg], { stdio: 'ignore' });
  fs.rmSync(png);
  group.forEach((pair, index) => console.log(`pairs5-${tag}-${sheet}.jpg  rows ${index * 2 + 1}-${index * 2 + 2}  ${pair.score.toFixed(2)}  ${pair.a}  |  ${pair.b}`));
}
fs.rmSync(scratch, { recursive: true, force: true });
console.log(`${list.length} pairs in ${sheet} sheets`);
for (const pair of skipped) console.log(`not ready (no three frames yet): ${pair}`);
