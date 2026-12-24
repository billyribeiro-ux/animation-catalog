// The gate takes each frame twice: the PNG (the thumb, used for the change numbers) and then a
// JPEG (the preview) a fraction of a second later. A row whose thumb and preview of the same
// frame differ is a row whose effect is over too fast to be seen. Prints every passing row of a
// wave in order of that difference for the frame after the interaction.
//   node /tmp/catalog-curate/volatile.mjs [wave=8] [min=8]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { load } from '/Users/billyribeiro/clones/animation-catalog/tools/lib.mjs';

const ROOT = '/Users/billyribeiro/clones/animation-catalog';
const args = process.argv.slice(2).map(Number);
const wave = args[0] ?? 8;
const min = args[1] ?? 8;
const W = 64;
const H = 36;
const { PNG } = await load('pngjs');
const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'volatile-'));
const small = (file, name) => {
  const out = path.join(scratch, name);
  execFileSync('sips', ['-z', String(H), String(W), file, '--out', out, '-s', 'format', 'png'], { stdio: 'ignore' });
  return PNG.sync.read(fs.readFileSync(out));
};
// mean absolute difference of the two images, as a percentage of full range
const distance = (one, two) => {
  let sum = 0;
  const count = W * H * 3;
  for (let i = 0; i < one.data.length; i += 4) {
    sum += Math.abs(one.data[i] - two.data[i]) + Math.abs(one.data[i + 1] - two.data[i + 1]) + Math.abs(one.data[i + 2] - two.data[i + 2]);
  }
  return (sum / count / 2.55);
};
const backlog = JSON.parse(fs.readFileSync(path.join(ROOT, 'backlog.json'), 'utf8'));
const rows = Object.entries(backlog).flatMap(([category, list]) => list.map((row) => ({ ...row, category }))).filter((row) => row.wave === wave);
const rated = new Map();
for (const line of fs.readFileSync('/tmp/catalog-curate/newrows.md', 'utf8').split('\n')) {
  const match = line.match(/^([a-z]+\.[a-z0-9-]+) — (best|good|weak|broken|open|nearly)/);
  if (match) rated.set(match[1], match[2]);
}
const out = [];
for (const row of rows) {
  const dir = path.join(ROOT, 'patterns', row.category, row.id.split('.')[1]);
  let report;
  try {
    report = JSON.parse(fs.readFileSync(path.join(ROOT, 'reports', `${row.id}.json`), 'utf8'));
  } catch {
    continue;
  }
  if (report.ok !== true || !fs.existsSync(path.join(dir, 'thumb-2.png'))) continue;
  const frames = [1, 2].map((column) => distance(small(path.join(dir, `thumb-${column}.png`), `t.png`), small(path.join(dir, `preview-${column}.jpg`), `p.png`)));
  out.push({ id: row.id, one: frames[0], two: frames[1], state: rated.get(row.id) ?? 'unread' });
}
out.sort((a, b) => b.one - a.one);
fs.rmSync(scratch, { recursive: true, force: true });
console.log(`${out.length} passing rows of wave ${wave}; thumb against preview of the frame after the interaction (mean difference in percent of range)`);
for (const row of out.filter((row) => row.one >= min)) console.log(`${String(row.one.toFixed(1)).padStart(5)}%  ${String(row.two.toFixed(1)).padStart(5)}%  ${row.state.padEnd(7)} ${row.id}`);
