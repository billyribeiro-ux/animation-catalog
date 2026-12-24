// Contact sheet of the saved frames of failed patterns (three frames each, six patterns per
// image), to triage card-size failures by eye in few reads.
//   node /tmp/catalog-curate3/contact3.mjs [first=1] [count=6]
import fs from 'node:fs';
import path from 'node:path';
import { load } from '/Users/billyribeiro/clones/animation-catalog/tools/lib.mjs';
const { PNG } = await load('pngjs');
const dir = '/tmp/catalog-curate3/cardfails';
const first = Number(process.argv[2] ?? 1);
const count = Number(process.argv[3] ?? 6);
const ids = [...new Set(fs.readdirSync(dir).map((name) => name.replace(/-391x220-dpr1-\d\.png$/, '')).filter((name) => fs.existsSync(path.join(dir, `${name}-391x220-dpr1-2.png`))))].sort();
const picked = ids.slice(first - 1, first - 1 + count);
const W = 391; const H = 220; const PAD = 6; const LABEL = 18;
const sheet = new PNG({ width: 3 * W + 4 * PAD, height: picked.length * (H + LABEL + PAD) + PAD });
sheet.data.fill(255);
const font = fs.readFileSync('/System/Library/Fonts/Menlo.ttc');
let tiny;
try { tiny = (await load('pngjs')).PNG; } catch {}
for (const [row, id] of picked.entries()) {
  for (const index of [0, 1, 2]) {
    const file = path.join(dir, `${id}-391x220-dpr1-${index}.png`);
    if (!fs.existsSync(file)) continue;
    const image = PNG.sync.read(fs.readFileSync(file));
    PNG.bitblt(image, sheet, 0, 0, Math.min(W, image.width), Math.min(H, image.height), PAD + index * (W + PAD), PAD + row * (H + LABEL + PAD) + LABEL);
  }
}
const out = `/tmp/catalog-curate3/look/cardfails-${first}.png`;
fs.writeFileSync(out, PNG.sync.write(sheet));
console.log(`${picked.length} patterns: ${picked.join(', ')} -> ${out} (rows in this order; frames left to right)`);
