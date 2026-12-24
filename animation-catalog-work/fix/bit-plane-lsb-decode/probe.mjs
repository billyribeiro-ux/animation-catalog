// Scratch probe for the bit-plane fix: build the planes exactly like main.js, then compare
// the grained plane 7 (current defect) against a clean (ungrained) plane 7, and check the
// band lumas near the bit-7 threshold. Also exports planes 6/4/0 for the other stops.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const ROOT = '/Users/billyribeiro/clones/animation-catalog';
const OUT = '/Users/billyribeiro/clones/animation-catalog-work/fix/bit-plane-lsb-decode';
const req = createRequire(path.join(ROOT, 'tools', 'node_modules', 'package.json'));
const { chromium } = req('playwright');

const W = 800;
const H = 500;
const BITS = 8;
const BIT_ON = 238;
const BIT_OFF = 13;
const GRAIN = 12;
const SEED = 90210;
const coverB64 = fs.readFileSync(path.join(ROOT, 'assets', 'depth-color.jpg')).toString('base64');

const browser = await chromium.launch({ args: ['--hide-scrollbars'] });
const page = await browser.newPage();
const out = await page.evaluate(async ({ coverB64, W, H, BITS, BIT_ON, BIT_OFF, GRAIN, SEED }) => {
  const mkCanvas = (w, h) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  };
  const mulberry32 = (seed) => {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  const img = new Image();
  img.src = `data:image/jpeg;base64,${coverB64}`;
  await img.decode();

  const cover = mkCanvas(W, H);
  const cctx = cover.getContext('2d', { willReadFrequently: true });
  const s = Math.max(W / img.naturalWidth, H / img.naturalHeight);
  const iw = img.naturalWidth * s;
  const ih = img.naturalHeight * s;
  cctx.drawImage(img, (W - iw) / 2, (H - ih) / 2, iw, ih);

  const clean = cctx.getImageData(0, 0, W, H);
  const noisy = cctx.getImageData(0, 0, W, H);
  const grain = mulberry32(SEED);
  for (let i = 0; i < noisy.data.length; i += 4) {
    const g = (grain() * 2 - 1) * GRAIN;
    noisy.data[i] += g;
    noisy.data[i + 1] += g;
    noisy.data[i + 2] += g;
  }

  // payload (same as main.js drawHidden + ditherBits), embedded one bit deep in both
  const hidden = mkCanvas(W, H);
  {
    const g = hidden.getContext('2d');
    g.fillStyle = '#000000';
    g.fillRect(0, 0, W, H);
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.arc(W * 0.68, H * 0.3, H * 0.155, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.moveTo(0, H);
    g.lineTo(0, H * 0.72);
    const peaks = [0.1, 0.63, 0.2, 0.7, 0.31, 0.58, 0.42, 0.68, 0.52, 0.62, 0.63, 0.72, 0.74, 0.6, 0.86, 0.71, 1, 0.64];
    for (let i = 0; i < peaks.length; i += 2) g.lineTo(W * peaks[i], H * peaks[i + 1]);
    g.lineTo(W, H);
    g.closePath();
    g.fill();
  }
  const hd = hidden.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, W, H).data;
  const bits = new Uint8Array(W * H);
  const lum = new Float32Array(W * H);
  for (let p = 0, i = 0; p < lum.length; p++, i += 4) lum[p] = 0.299 * hd[i] + 0.587 * hd[i + 1] + 0.114 * hd[i + 2];
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const p = y * W + x;
      const old = lum[p];
      const v = old >= 128 ? 1 : 0;
      bits[p] = v;
      const err = old - (v ? 255 : 0);
      if (x + 1 < W) lum[p + 1] += err * 0.4375;
      if (y + 1 < H) {
        if (x > 0) lum[p + W - 1] += err * 0.1875;
        lum[p + W] += err * 0.3125;
        if (x + 1 < W) lum[p + W + 1] += err * 0.0625;
      }
    }
  }
  for (const data of [clean.data, noisy.data]) {
    for (let p = 0, i = 0; p < bits.length; p++, i += 4) {
      const b = bits[p];
      data[i] = (data[i] & 0xfe) | b;
      data[i + 1] = (data[i + 1] & 0xfe) | b;
      data[i + 2] = (data[i + 2] & 0xfe) | b;
    }
  }

  function planeCanvas(data, k) {
    const c = mkCanvas(W, H);
    const g = c.getContext('2d');
    const im = g.createImageData(W, H);
    for (let p = 0, i = 0; p < W * H; p++, i += 4) {
      const v = (data[i] >> k) & 1 ? BIT_ON : BIT_OFF;
      im.data[i] = v;
      im.data[i + 1] = v;
      im.data[i + 2] = v;
      im.data[i + 3] = 255;
    }
    g.putImageData(im, 0, 0);
    return c;
  }

  // luma stats: histogram near the bit-7 threshold and per-band modal luma
  const luma = new Float32Array(W * H);
  for (let p = 0, i = 0; p < W * H; p++, i += 4) {
    luma[p] = 0.299 * clean.data[i] + 0.587 * clean.data[i + 1] + 0.114 * clean.data[i + 2];
  }
  const hist = {};
  for (let p = 0; p < W * H; p++) {
    const b = Math.round(luma[p] / 16) * 16;
    hist[b] = (hist[b] || 0) + 1;
  }
  const near128 = Object.keys(hist)
    .map(Number)
    .filter((b) => Math.abs(b - 128) <= 24)
    .sort((a, b) => a - b)
    .map((b) => `${b}:${hist[b]}`)
    .join(' ');
  // dot density in the mid-mountain band: sample rows 300-420 of the plane (mid mountains)
  function dotDensity(data, k, y0, y1) {
    let n = 0, dark = 0;
    for (let y = y0; y < y1; y++) {
      for (let x = 0; x < W; x++) {
        const i = (y * W + x) * 4;
        n++;
        if (!((data[i] >> k) & 1)) dark++;
      }
    }
    return dark / n;
  }

  const planes = {
    p7grain: planeCanvas(noisy.data, 7),
    p7clean: planeCanvas(clean.data, 7),
    p6clean: planeCanvas(clean.data, 6),
    p4grain: planeCanvas(noisy.data, 4),
    p0grain: planeCanvas(noisy.data, 0),
  };
  const pngs = {};
  for (const [k, c] of Object.entries(planes)) pngs[k] = c.toDataURL('image/png');
  return {
    near128,
    dotGrain7: dotDensity(noisy.data, 7, 300, 420),
    dotClean7: dotDensity(clean.data, 7, 300, 420),
    dotClean7Upper: dotDensity(clean.data, 7, 170, 300),
    dotGrain7Upper: dotDensity(noisy.data, 7, 170, 300),
    pngs,
  };
}, { coverB64, W, H, BITS, BIT_ON, BIT_OFF, GRAIN, SEED });

console.log('luma histogram buckets near 128:', out.near128);
console.log(`plane7 dark-dot density mid-band rows 300-420: grained ${(out.dotGrain7 * 100).toFixed(1)}%  clean ${(out.dotClean7 * 100).toFixed(1)}%`);
console.log(`plane7 dark-dot density rows 170-300: grained ${(out.dotGrain7Upper * 100).toFixed(1)}%  clean ${(out.dotClean7Upper * 100).toFixed(1)}%`);
for (const [k, v] of Object.entries(out.pngs)) {
  fs.writeFileSync(path.join(OUT, `bp-${k}.png`), Buffer.from(v.split(',')[1], 'base64'));
}
await browser.close();
console.log('done');
