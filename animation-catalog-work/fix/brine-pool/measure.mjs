// Measure the sheet->pool continuity in preview-2.bmp (1280x720 24-bit BMP). Scratch tool.
import { readFileSync } from 'node:fs';

const buf = readFileSync('/Users/billyribeiro/clones/animation-catalog-work/fix/brine-pool/preview-2.bmp');
const off = buf.readUInt32LE(10); // pixel data offset
const w = buf.readInt32LE(18), h = buf.readInt32LE(22);
const rowSize = Math.ceil((w * 3) / 4) * 4;
const topDown = h < 0;
const H = Math.abs(h);
const lum = (x, y) => {
  const yy = topDown ? y : H - 1 - y;
  const i = off + yy * rowSize + x * 3;
  return (buf[i] + buf[i + 1] + buf[i + 2]) / 3;
};

// For sample columns, print luminance profile transitions between y=220 and y=560
for (const x of [300, 350, 390, 440, 500, 560]) {
  let runs = [];
  let cur = null;
  for (let y = 220; y <= 560; y++) {
    const l = lum(x, y);
    const band = l > 150 ? 'pale' : l > 70 ? 'mid' : 'dark';
    if (!cur || cur.band !== band) { cur = { band, y0: y, y1: y, min: l, max: l }; runs.push(cur); }
    else { cur.y1 = y; cur.min = Math.min(cur.min, l); cur.max = Math.max(cur.max, l); }
  }
  console.log(`x=${x}: ` + runs.map(r => `${r.band}[${r.y0}-${r.y1}]`).join(' '));
}

// exact waterline at the landing: first y (from 560 upward) where pale starts, per column
for (const x of [200, 260, 320, 390, 460, 520]) {
  let wy = null;
  for (let y = 420; y <= 600; y++) { if (lum(x, y) > 150) { wy = y; break; } }
  console.log(`x=${x}: milky pool starts y=${wy}`);
}
