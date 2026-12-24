// Scratch probe for the ELA pattern fix. Two stages in one run:
//   1) seam scan over candidate clone sources (numbers only)
//   2) for the best source, apply candidate "different resaving history" treatments,
//      measure the measured residual ratio + flare, and export plate/crop/heat PNGs.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const ROOT = '/Users/billyribeiro/clones/animation-catalog';
const OUT = '/Users/billyribeiro/clones/animation-catalog-work/fix/ela-error-heatmap-bloom';
const req = createRequire(path.join(ROOT, 'tools', 'node_modules', 'package.json'));
const { chromium } = req('playwright');

const PATCH = { x: 452, y: 148, w: 236, h: 208 };
const JPEG_Q = 0.72;
const photoB64 = fs.readFileSync(path.join(ROOT, 'assets', 'abstract-05.jpg')).toString('base64');

const browser = await chromium.launch({ args: ['--hide-scrollbars'] });
const page = await browser.newPage();

// ---------- stage 1: seam scan ----------
const scan = await page.evaluate(async ({ photoB64, PATCH }) => {
  const img = new Image();
  img.src = `data:image/jpeg;base64,${photoB64}`;
  await img.decode();
  const mkCanvas = (w, h) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  };
  function buildPlate(src, flip) {
    const plate = mkCanvas(800, 500);
    const g = plate.getContext('2d', { willReadFrequently: true });
    g.drawImage(img, 0, 0, 800, 500);
    g.save();
    if (flip) {
      g.translate(PATCH.x + PATCH.w, PATCH.y);
      g.scale(-1, 1);
      g.drawImage(plate, src.x, src.y, PATCH.w, PATCH.h, 0, 0, PATCH.w, PATCH.h);
    } else {
      g.drawImage(plate, src.x, src.y, PATCH.w, PATCH.h, PATCH.x, PATCH.y, PATCH.w, PATCH.h);
    }
    g.restore();
    return plate;
  }
  const luma = (d, i) => 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
  function seams(plate) {
    const d = plate.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, 800, 500).data;
    const col = (x, y0, y1) => {
      const o = [];
      for (let y = y0; y < y1; y++) o.push(luma(d, (y * 800 + x) * 4));
      return o;
    };
    const row = (y, x0, x1) => {
      const o = [];
      for (let x = x0; x < x1; x++) o.push(luma(d, (y * 800 + x) * 4));
      return o;
    };
    const stat = (a) => {
      const s = [...a].sort((x, y) => x - y);
      return {
        mean: a.reduce((t, v) => t + v, 0) / a.length,
        p99: s[Math.floor(s.length * 0.99)],
        max: s[s.length - 1],
        over15: a.filter((v) => v > 15).length,
      };
    };
    const diff = (a, b) => a.map((v, i) => Math.abs(v - b[i]));
    const { x, y, w, h } = PATCH;
    return {
      left: stat(diff(col(x - 1, y, y + h), col(x, y, y + h))),
      right: stat(diff(col(x + w - 1, y, y + h), col(x + w, y, y + h))),
      top: stat(diff(row(y - 1, x, x + w), row(y, x, x + w))),
      bottom: stat(diff(row(y + h - 1, x, x + w), row(y + h, x, x + w))),
    };
  }
  const candidates = [];
  for (const sx of [20, 56, 116, 176, 216]) {
    for (const sy of [116, 132, 148, 164, 180]) {
      candidates.push({ x: sx, y: sy, flip: false });
      candidates.push({ x: sx, y: sy, flip: true });
    }
  }
  candidates.push({ x: 56, y: 244, flip: true }); // the current (defective) choice
  return candidates.map((src) => ({ src, seams: seams(buildPlate(src, src.flip)) }));
}, { photoB64, PATCH });

console.log('=== seam scan: per seam mean/p99/max |dLuma| (count > 15) ===');
const scored = scan.map((c) => {
  const s = c.seams;
  const worstMax = Math.max(s.left.max, s.right.max, s.top.max, s.bottom.max);
  const worstMean = Math.max(s.left.mean, s.right.mean, s.top.mean, s.bottom.mean);
  const over15 = s.left.over15 + s.right.over15 + s.top.over15 + s.bottom.over15;
  return { ...c, worstMax, worstMean, over15 };
});
scored.sort((a, b) => a.over15 - b.over15 || a.worstMax - b.worstMax);
for (const c of scored) {
  const s = c.seams;
  console.log(
    `src(${String(c.src.x).padStart(3)},${String(c.src.y).padStart(3)}) flip=${c.src.flip ? 1 : 0} | ` +
    `L ${s.left.mean.toFixed(1)}/${s.left.p99}/${s.left.max}(${s.left.over15}) ` +
    `R ${s.right.mean.toFixed(1)}/${s.right.p99}/${s.right.max}(${s.right.over15}) ` +
    `T ${s.top.mean.toFixed(1)}/${s.top.p99}/${s.top.max}(${s.top.over15}) ` +
    `B ${s.bottom.mean.toFixed(1)}/${s.bottom.p99}/${s.bottom.max}(${s.bottom.over15}) ` +
    `=> worstMean ${c.worstMean.toFixed(1)} worstMax ${c.worstMax.toFixed(1)} over15 ${c.over15}`
  );
}

// ---------- stage 2: treatments on the best source ----------
const best = scored[0].src;
console.log(`\nchosen source: (${best.x},${best.y}) flip=${best.flip}`);

const stage2 = await page.evaluate(async ({ photoB64, PATCH, JPEG_Q, src, flip }) => {
  const img = new Image();
  img.src = `data:image/jpeg;base64,${photoB64}`;
  await img.decode();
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
  function buildPlate() {
    const plate = mkCanvas(800, 500);
    const g = plate.getContext('2d', { willReadFrequently: true });
    g.drawImage(img, 0, 0, 800, 500);
    g.save();
    if (flip) {
      g.translate(PATCH.x + PATCH.w, PATCH.y);
      g.scale(-1, 1);
      g.drawImage(plate, src.x, src.y, PATCH.w, PATCH.h, 0, 0, PATCH.w, PATCH.h);
    } else {
      g.drawImage(plate, src.x, src.y, PATCH.w, PATCH.h, PATCH.x, PATCH.y, PATCH.w, PATCH.h);
    }
    g.restore();
    return plate;
  }
  function addNoise(plate, noiseAmp, blockAmp) {
    const g = plate.getContext('2d', { willReadFrequently: true });
    const pd = g.getImageData(PATCH.x, PATCH.y, PATCH.w, PATCH.h);
    const rand = mulberry32(112358);
    const bx = Math.ceil(PATCH.w / 8);
    const by = Math.ceil(PATCH.h / 8);
    const blockOff = new Float32Array(bx * by);
    for (let i = 0; i < blockOff.length; i++) blockOff[i] = (rand() * 2 - 1) * blockAmp;
    for (let y = 0; y < PATCH.h; y++) {
      for (let x = 0; x < PATCH.w; x++) {
        const i = (y * PATCH.w + x) * 4;
        const off = blockOff[Math.floor(y / 8) * bx + Math.floor(x / 8)] + (rand() * 2 - 1) * noiseAmp;
        for (let c = 0; c < 3; c++) pd.data[i + c] = Math.max(0, Math.min(255, pd.data[i + c] + off));
      }
    }
    g.putImageData(pd, PATCH.x, PATCH.y);
  }
  async function resavePatch(plate, q) {
    const g = plate.getContext('2d');
    const pc = mkCanvas(PATCH.w, PATCH.h);
    pc.getContext('2d').drawImage(plate, PATCH.x, PATCH.y, PATCH.w, PATCH.h, 0, 0, PATCH.w, PATCH.h);
    const rec = new Image();
    rec.src = pc.toDataURL('image/jpeg', q);
    await rec.decode();
    g.drawImage(rec, PATCH.x, PATCH.y);
  }
  function residualMap(plate) {
    const rc = document.createElement('canvas');
    return plate.toDataURL('image/jpeg', JPEG_Q).then(() => rc);
  }
  async function roundTrip(plate) {
    const rec = new Image();
    rec.src = plate.toDataURL('image/jpeg', JPEG_Q);
    await rec.decode();
    const rc = mkCanvas(800, 500);
    const rg = rc.getContext('2d', { willReadFrequently: true });
    rg.drawImage(rec, 0, 0);
    return rg.getImageData(0, 0, 800, 500).data;
  }
  const LUT = (() => {
    const stops = [[0.0,[6,8,14]],[0.18,[22,30,66]],[0.38,[80,32,116]],[0.58,[178,40,82]],[0.78,[243,110,44]],[0.92,[255,196,62]],[1.0,[255,248,220]]];
    const lut = new Uint8ClampedArray(256 * 3);
    for (let i = 0; i < 256; i++) {
      const v = i / 255;
      let s = 0;
      while (s < stops.length - 2 && v > stops[s + 1][0]) s++;
      const a = stops[s][0], b = stops[s + 1][0];
      const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
      for (let c = 0; c < 3; c++) lut[i * 3 + c] = stops[s][1][c] + (stops[s + 1][1][c] - stops[s][1][c]) * t;
    }
    return lut;
  })();

  const variants = [
    { name: 'current-noise-26-20', fn: async (p) => addNoise(p, 26, 20) },
    { name: 'resave-q030', fn: (p) => resavePatch(p, 0.30) },
    { name: 'resave-q042', fn: (p) => resavePatch(p, 0.42) },
    { name: 'resave-q052', fn: (p) => resavePatch(p, 0.52) },
    { name: 'resave-q062', fn: (p) => resavePatch(p, 0.62) },
    { name: 'resave-q075', fn: (p) => resavePatch(p, 0.75) },
    { name: 'resave-q042-noise8-6', fn: async (p) => { await resavePatch(p, 0.42); addNoise(p, 8, 6); } },
    { name: 'resave-q052-noise8-6', fn: async (p) => { await resavePatch(p, 0.52); addNoise(p, 8, 6); } },
    { name: 'resave2-q052-q092', fn: async (p) => { await resavePatch(p, 0.52); await resavePatch(p, 0.92); } },
  ];

  const out = {};
  for (const v of variants) {
    const plate = buildPlate();
    await v.fn(plate);
    const b = await roundTrip(plate);
    const a = plate.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, 800, 500).data;
    const res = new Float32Array(800 * 500);
    for (let p = 0, i = 0; p < res.length; p++, i += 4) {
      res[p] = Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2]));
    }
    const amb = [];
    for (let y = 0; y < 500; y += 2) {
      for (let x = 0; x < 800; x += 2) {
        const inPatch = x >= PATCH.x - 6 && x < PATCH.x + PATCH.w + 6 && y >= PATCH.y - 6 && y < PATCH.y + PATCH.h + 6;
        if (!inPatch) amb.push(res[y * 800 + x]);
      }
    }
    amb.sort((x, y) => x - y);
    const p98 = amb[Math.floor(amb.length * 0.98)] || 8;
    const norm = Math.max(p98 * 2.6, 12);
    let inSum = 0, inN = 0, outSum = 0, outN = 0, inV = 0;
    for (let y = 0; y < 500; y++) {
      for (let x = 0; x < 800; x++) {
        const p = y * 800 + x;
        const vv = Math.pow(Math.min(1, res[p] / norm), 0.72);
        if (x >= PATCH.x && x < PATCH.x + PATCH.w && y >= PATCH.y && y < PATCH.y + PATCH.h) {
          inSum += res[p]; inN++; inV += vv;
        } else { outSum += res[p]; outN++; }
      }
    }
    const stats = {
      ratio: (inSum / inN) / Math.max(0.5, outSum / outN),
      meanIn: inSum / inN,
      meanOut: outSum / outN,
      p98,
      norm,
      meanFlareV: inV / inN,
    };
    // heat png
    const heat = mkCanvas(800, 500);
    const hg = heat.getContext('2d');
    const hd = hg.createImageData(800, 500);
    for (let p = 0, i = 0; p < 800 * 500; p++, i += 4) {
      const vv = Math.pow(Math.min(1, res[p] / norm), 0.72);
      const li = Math.min(255, (vv * 255) | 0) * 3;
      hd.data[i] = LUT[li]; hd.data[i + 1] = LUT[li + 1]; hd.data[i + 2] = LUT[li + 2]; hd.data[i + 3] = 255;
    }
    hg.putImageData(hd, 0, 0);
    // crop png (patch + 24px margin)
    const crop = mkCanvas(PATCH.w + 48, PATCH.h + 48);
    crop.getContext('2d').drawImage(plate, PATCH.x - 24, PATCH.y - 24, PATCH.w + 48, PATCH.h + 48, 0, 0, PATCH.w + 48, PATCH.h + 48);
    out[v.name] = {
      stats,
      platePng: plate.toDataURL('image/png'),
      cropPng: crop.toDataURL('image/png'),
      heatPng: heat.toDataURL('image/png'),
    };
  }
  return out;
}, { photoB64, PATCH, JPEG_Q, src: best, flip: best.flip });

for (const [name, v] of Object.entries(stage2)) {
  const s = v.stats;
  fs.writeFileSync(path.join(OUT, `plate-${name}.png`), Buffer.from(v.platePng.split(',')[1], 'base64'));
  fs.writeFileSync(path.join(OUT, `crop-${name}.png`), Buffer.from(v.cropPng.split(',')[1], 'base64'));
  fs.writeFileSync(path.join(OUT, `heat-${name}.png`), Buffer.from(v.heatPng.split(',')[1], 'base64'));
  console.log(`${name}: ratio ${s.ratio.toFixed(2)}  meanIn ${s.meanIn.toFixed(1)}  meanOut ${s.meanOut.toFixed(1)}  p98 ${s.p98.toFixed(1)}  norm ${s.norm.toFixed(1)}  flareV ${s.meanFlareV.toFixed(3)}`);
}

await browser.close();
console.log('\nPNGs written to', OUT);
