// Measure HSV saturation of enamel regions in a preview frame.
// Usage: node measure.mjs <frame.jpg>
// Converts JPG->PNG with sips, samples windows at 1280x720-reference coords,
// reports mean RGB + mean saturation of the most-saturated 30% of each window.
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const require = createRequire('/Users/billyribeiro/clones/animation-catalog/tools/package.json');
const { PNG } = require('pngjs');

const jpg = process.argv[2];
if (!jpg || !fs.existsSync(jpg)) { console.error('no frame:', jpg); process.exit(1); }
const tmp = '/Users/billyribeiro/clones/animation-catalog-work/fix/cloisonne-light/' + path.basename(jpg, '.jpg') + '.png';
execFileSync('sips', ['-s', 'format', 'png', jpg, '--out', tmp], { stdio: 'ignore' });
const png = PNG.sync.read(fs.readFileSync(tmp));
fs.unlinkSync(tmp);

const sx = png.width / 1280;
const sy = png.height / 720;
const W = Math.max(6, Math.round(14 * Math.max(sx, sy))); // half-window in actual pixels

const regions = [
  ['petal-top/cobalt   ', 743, 200],
  ['ring-left/cobalt   ', 594, 255],
  ['leaf-left/teal     ', 576, 328],
  ['centre/crimson     ', 745, 360],
  ['ring-right/crimson ', 876, 243],
  ['petal-right/teal   ', 887, 313],
  ['leaf-botright/teal ', 884, 500],
  ['petal-botleft/coblt', 655, 510],
];

const rgb2hsv = (r, g, b) => {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  let h = 0;
  if (d > 0) {
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h = (h * 60 + 360) % 360;
  }
  return [h, max === 0 ? 0 : d / max, max];
};

console.log(path.basename(jpg), `${png.width}x${png.height}`);
for (const [name, rx, ry] of regions) {
  const cx = Math.round(rx * sx), cy = Math.round(ry * sy);
  const px = [];
  for (let y = cy - W; y <= cy + W; y++) {
    for (let x = cx - W; x <= cx + W; x++) {
      if (x < 0 || y < 0 || x >= png.width || y >= png.height) continue;
      const i = (y * png.width + x) * 4;
      px.push([png.data[i], png.data[i + 1], png.data[i + 2]]);
    }
  }
  const scored = px.map(([r, g, b]) => {
    const [h, s, v] = rgb2hsv(r, g, b);
    return { r, g, b, h, s, v, key: s * v };
  }).sort((a, b) => b.key - a.key);
  const top = scored.slice(0, Math.max(8, Math.round(scored.length * 0.3)));
  const avg = (f) => top.reduce((a, p) => a + f(p), 0) / top.length;
  const R = Math.round(avg((p) => p.r)), G = Math.round(avg((p) => p.g)), B = Math.round(avg((p) => p.b));
  const hex = '#' + [R, G, B].map((v) => v.toString(16).padStart(2, '0')).join('');
  const [h, s] = rgb2hsv(R, G, B);
  console.log(`${name} rgb ${hex}  hue ${h.toFixed(0).padStart(3)}  sat(mean top30%) ${s.toFixed(2)}  sat(max) ${scored[0].s.toFixed(2)}`);
}
