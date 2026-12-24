// Scratch probe 2 for the ELA fix: with an IN-PLACE doctored region (no clone displacement,
// so no content seams), find a planted "quantisation noise" mix that is invisible at 1:1 but
// still makes the residual flare (meanIn ~ 7-10, ratio ~ 2.5-3.5). Also measures the asset's
// own grain for calibration. Exports plate/crop/diff/heat PNGs per variant.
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
const out = await page.evaluate(async ({ photoB64, PATCH, JPEG_Q }) => {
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

  function basePlate() {
    const plate = mkCanvas(800, 500);
    plate.getContext('2d', { willReadFrequently: true }).drawImage(img, 0, 0, 800, 500);
    return plate;
  }

  // plant noise inside the patch of an already-built plate
  function plant(plate, { luma = 0, block = 0, chroma2 = 0, chromaPix = 0 } = {}) {
    const g = plate.getContext('2d', { willReadFrequently: true });
    const pd = g.getImageData(PATCH.x, PATCH.y, PATCH.w, PATCH.h);
    const rand = mulberry32(112358);
    const bx = Math.ceil(PATCH.w / 8);
    const by = Math.ceil(PATCH.h / 8);
    const blockOff = new Float32Array(bx * by);
    for (let i = 0; i < blockOff.length; i++) blockOff[i] = (rand() * 2 - 1) * block;
    // one chroma offset per 2x2 block
    const cx = Math.ceil(PATCH.w / 2);
    const cy = Math.ceil(PATCH.h / 2);
    const cOff = new Float32Array(cx * cy * 2);
    for (let i = 0; i < cx * cy; i++) {
      cOff[i * 2] = (rand() * 2 - 1) * chroma2;
      cOff[i * 2 + 1] = (rand() * 2 - 1) * chroma2;
    }
    for (let y = 0; y < PATCH.h; y++) {
      for (let x = 0; x < PATCH.w; x++) {
        const i = (y * PATCH.w + x) * 4;
        const r = pd.data[i], gg = pd.data[i + 1], b = pd.data[i + 2];
        // BT.601 full-range
        const Y = 0.299 * r + 0.587 * gg + 0.114 * b;
        let Cb = -0.168736 * r - 0.331264 * gg + 0.5 * b;
        let Cr = 0.5 * r - 0.418688 * gg - 0.081312 * b;
        Cb += cOff[(Math.floor(y / 2) * cx + Math.floor(x / 2)) * 2] + (rand() * 2 - 1) * chromaPix;
        Cr += cOff[(Math.floor(y / 2) * cx + Math.floor(x / 2)) * 2 + 1] + (rand() * 2 - 1) * chromaPix;
        const lOff = blockOff[Math.floor(y / 8) * bx + Math.floor(x / 8)] + (rand() * 2 - 1) * luma;
        const Y2 = Math.max(0, Math.min(255, Y + lOff));
        let R = Y2 + 1.402 * Cr;
        let G = Y2 - 0.344136 * Cb - 0.714136 * Cr;
        let B = Y2 + 1.772 * Cb;
        pd.data[i] = Math.max(0, Math.min(255, R));
        pd.data[i + 1] = Math.max(0, Math.min(255, G));
        pd.data[i + 2] = Math.max(0, Math.min(255, B));
      }
    }
    g.putImageData(pd, PATCH.x, PATCH.y);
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

  // asset's own grain: neighbour-difference rms in flat regions
  const pristine = basePlate();
  const pd0 = pristine.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, 800, 500).data;
  function grainMeasure(x0, y0, w, h) {
    let n = 0, sAdj = 0, sCb = 0, sCr = 0, sL = 0;
    const Y = (i) => 0.299 * pd0[i] + 0.587 * pd0[i + 1] + 0.114 * pd0[i + 2];
    const Cb = (i) => -0.168736 * pd0[i] - 0.331264 * pd0[i + 1] + 0.5 * pd0[i + 2];
    const Cr = (i) => 0.5 * pd0[i] - 0.418688 * pd0[i + 1] - 0.081312 * pd0[i + 2];
    for (let y = y0; y < y0 + h; y++) {
      for (let x = x0; x < x0 + w - 1; x++) {
        const i = (y * 800 + x) * 4;
        const j = (y * 800 + x + 1) * 4;
        sAdj += Y(j) - Y(i);
        sL += (Y(j) - Y(i)) ** 2;
        sCb += (Cb(j) - Cb(i)) ** 2;
        sCr += (Cr(j) - Cr(i)) ** 2;
        n++;
      }
    }
    return {
      adjLumaRms: Math.sqrt(sL / n),
      adjCbRms: Math.sqrt(sCb / n),
      adjCrRms: Math.sqrt(sCr / n),
      adjMean: sAdj / n,
    };
  }
  const grain = {
    sky: grainMeasure(360, 30, 200, 60),
    salmon: grainMeasure(500, 240, 160, 60),
    midred: grainMeasure(300, 370, 160, 50),
  };

  const variants = [
    { name: 'v1-defect-luma26-block20', p: { luma: 26, block: 20 } },
    { name: 'v2-luma12-block8', p: { luma: 12, block: 8 } },
    { name: 'v3-chroma2x2-24-pix10-luma4', p: { chroma2: 24, chromaPix: 10, luma: 4 } },
    { name: 'v4-chroma2x2-32-pix14-luma5', p: { chroma2: 32, chromaPix: 14, luma: 5 } },
    { name: 'v5-chroma2x2-40-pix18-luma6', p: { chroma2: 40, chromaPix: 18, luma: 6 } },
    { name: 'v6-chroma2x2-16-pix8-luma3', p: { chroma2: 16, chromaPix: 8, luma: 3 } },
    { name: 'v7-luma16-block12', p: { luma: 16, block: 12 } },
    { name: 'v8-chroma2x2-32-pix14-luma8-block6', p: { chroma2: 32, chromaPix: 14, luma: 8, block: 6 } },
  ];

  const pristineData = pristine.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, 800, 500);
  const results = {};
  for (const v of variants) {
    const plate = basePlate();
    plant(plate, v.p);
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
    // visible-difference map: |planted - pristine| max channel, amplified 8x, clipped
    const diffC = mkCanvas(800, 500);
    const dg = diffC.getContext('2d');
    const dd = dg.createImageData(800, 500);
    const base = pristineData.data;
    for (let p = 0, i = 0; p < 800 * 500; p++, i += 4) {
      const d = Math.max(Math.abs(a[i] - base[i]), Math.abs(a[i + 1] - base[i + 1]), Math.abs(a[i + 2] - base[i + 2]));
      const s = Math.min(255, d * 8);
      dd.data[i] = s; dd.data[i + 1] = s; dd.data[i + 2] = s; dd.data[i + 3] = 255;
    }
    dg.putImageData(dd, 0, 0);
    const heat = mkCanvas(800, 500);
    const hg = heat.getContext('2d');
    const hd = hg.createImageData(800, 500);
    for (let p = 0, i = 0; p < 800 * 500; p++, i += 4) {
      const vv = Math.pow(Math.min(1, res[p] / norm), 0.72);
      const li = Math.min(255, (vv * 255) | 0) * 3;
      hd.data[i] = LUT[li]; hd.data[i + 1] = LUT[li + 1]; hd.data[i + 2] = LUT[li + 2]; hd.data[i + 3] = 255;
    }
    hg.putImageData(hd, 0, 0);
    const crop = mkCanvas(PATCH.w + 48, PATCH.h + 48);
    crop.getContext('2d').drawImage(plate, PATCH.x - 24, PATCH.y - 24, PATCH.w + 48, PATCH.h + 48, 0, 0, PATCH.w + 48, PATCH.h + 48);
    const cropDiff = mkCanvas(PATCH.w + 48, PATCH.h + 48);
    cropDiff.getContext('2d').drawImage(diffC, PATCH.x - 24, PATCH.y - 24, PATCH.w + 48, PATCH.h + 48, 0, 0, PATCH.w + 48, PATCH.h + 48);
    results[v.name] = {
      stats: {
        ratio: (inSum / inN) / Math.max(0.5, outSum / outN),
        meanIn: inSum / inN,
        meanOut: outSum / outN,
        p98,
        norm,
        meanFlareV: inV / inN,
      },
      plate: plate.toDataURL('image/png'),
      crop: crop.toDataURL('image/png'),
      diff: cropDiff.toDataURL('image/png'),
      heat: heat.toDataURL('image/png'),
    };
  }
  return { grain, results };
}, { photoB64, PATCH, JPEG_Q });

console.log('asset neighbour-difference rms (flat regions):', JSON.stringify(out.grain, null, 1));
for (const [name, v] of Object.entries(out.results)) {
  const s = v.stats;
  fs.writeFileSync(path.join(OUT, `p2-plate-${name}.png`), Buffer.from(v.plate.split(',')[1], 'base64'));
  fs.writeFileSync(path.join(OUT, `p2-crop-${name}.png`), Buffer.from(v.crop.split(',')[1], 'base64'));
  fs.writeFileSync(path.join(OUT, `p2-diff-${name}.png`), Buffer.from(v.diff.split(',')[1], 'base64'));
  fs.writeFileSync(path.join(OUT, `p2-heat-${name}.png`), Buffer.from(v.heat.split(',')[1], 'base64'));
  console.log(`${name}: ratio ${s.ratio.toFixed(2)}  meanIn ${s.meanIn.toFixed(1)}  meanOut ${s.meanOut.toFixed(1)}  p98 ${s.p98.toFixed(1)}  norm ${s.norm.toFixed(1)}  flareV ${s.meanFlareV.toFixed(3)}`);
}
await browser.close();
console.log('done');
