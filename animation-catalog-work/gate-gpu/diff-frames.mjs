// Per pattern and frame, how much do the software and the GPU frame differ?
// pixelmatch threshold 0.12 on the full-resolution frames of the chosen repeats.
// usage: node diff-frames.mjs   (reads chosen-repeats.json)
import fs from 'node:fs';
import path from 'node:path';
import { load } from '/Users/billyribeiro/clones/animation-catalog/tools/lib.mjs';

const BASE = '/Users/billyribeiro/clones/animation-catalog-work/gate-gpu';
const { PNG } = await load('pngjs');
const pixelmatchModule = await load('pixelmatch');
const pixelmatch = typeof pixelmatchModule === 'function' ? pixelmatchModule : pixelmatchModule.default;

const choices = JSON.parse(fs.readFileSync(path.join(BASE, 'chosen-repeats.json'), 'utf8'));
const framePath = (mode, repeat, id, index) => {
  const root = path.join(BASE, `${mode === 'software' ? 'sw' : 'gpu'}-r${repeat}`);
  for (const lane of fs.readdirSync(root).filter((n) => /^lane\d+$/.test(n))) {
    const file = path.join(root, lane, 'patterns', id.split('.')[0], id.split('.')[1], `frame-${index}.png`);
    if (fs.existsSync(file)) return file;
  }
  return null;
};

const out = [];
for (const [id, pick] of Object.entries(choices)) {
  const frames = [];
  for (let i = 0; i < 3; i++) {
    const swFile = framePath('software', pick.software.repeat, id, i);
    const gpuFile = framePath('gpu', pick.gpu.repeat, id, i);
    if (!swFile || !gpuFile) { frames.push({ frame: i, error: 'missing frame' }); continue; }
    const a = PNG.sync.read(fs.readFileSync(swFile));
    const b = PNG.sync.read(fs.readFileSync(gpuFile));
    if (a.width !== b.width || a.height !== b.height) { frames.push({ frame: i, error: `size mismatch ${a.width}x${a.height} vs ${b.width}x${b.height}` }); continue; }
    const count = pixelmatch(a.data, b.data, null, a.width, a.height, { threshold: 0.12 });
    frames.push({ frame: i, diffPercent: +((count / (a.width * a.height)) * 100).toFixed(2), swFile, gpuFile });
  }
  out.push({ id, softwareRepeat: pick.software.repeat, gpuRepeat: pick.gpu.repeat, frames });
  const line = frames.map((f) => `#${f.frame} ${f.diffPercent != null ? f.diffPercent + '%' : f.error}`).join('  ');
  console.log(`${id.padEnd(44)} ${line}`);
}
fs.writeFileSync(path.join(BASE, 'frame-diffs.json'), JSON.stringify(out, null, 2) + '\n');
const big = out.flatMap((entry) => entry.frames.filter((f) => (f.diffPercent ?? 0) > 5).map((f) => ({ id: entry.id, ...f })));
console.log(`\nframes above 5%: ${big.length}`);
for (const f of big) console.log(`  ${f.id} #${f.frame}: ${f.diffPercent}%`);
