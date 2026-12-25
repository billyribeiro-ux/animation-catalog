import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// Classic ZX Spectrum grid dimensions (16:10 match to /assets/abstract-07.jpg)
const GRID_W = 256;
const GRID_H = 160;
const CELL_SIZE = 8;
const MAX_DPR = 1.5;

// Classic ZX Spectrum 16-colour palette (8 normal + 8 bright)
const ZX_NORMAL = [
  [0, 0, 0],       // black
  [0, 0, 215],     // blue
  [215, 0, 0],     // red
  [215, 0, 215],   // magenta
  [0, 215, 0],     // green
  [0, 215, 215],   // cyan
  [215, 215, 0],   // yellow
  [215, 215, 215], // white
];

const ZX_BRIGHT = [
  [0, 0, 0],
  [0, 0, 255],
  [255, 0, 0],
  [255, 0, 255],
  [0, 255, 0],
  [0, 255, 255],
  [255, 255, 0],
  [255, 255, 255],
];

// 4x4 Bayer matrix normalized to [0..1)
const BAYER_4 = [
  0, 8, 2, 10,
  12, 4, 14, 6,
  3, 11, 1, 9,
  15, 7, 13, 5,
].map((v) => (v + 0.5) / 16);

const canvas = document.getElementById('display');
const ctx = canvas.getContext('2d', { alpha: false });
const wrap = document.getElementById('screen-wrap');

const valBitmap = document.getElementById('val-bitmap');
const valClash = document.getElementById('val-clash');
const meterBitmap = document.getElementById('meter-bitmap');
const meterClash = document.getElementById('meter-clash');
const readoutCell = document.getElementById('readout-cell');
const readoutState = document.getElementById('readout-state');
const readoutColours = document.getElementById('readout-colours');
const readoutPct = document.getElementById('readout-pct');
const metaMode = document.getElementById('meta-mode');
const chipLeft = document.getElementById('chip-left');
const chipRight = document.getElementById('chip-right');

// Precomputed offscreen buffers
const messCanvas = makeOffscreen(GRID_W, GRID_H);     // Exaggerated retro 8x8 clash mess
const clashCanvas = makeOffscreen(GRID_W, GRID_H);    // Authentic 8x8 ZX attribute + crisp 1-bit detail
const sub4Canvas = makeOffscreen(GRID_W, GRID_H);     // Refined 4x4 attribute bridge
const monoCanvas = makeOffscreen(GRID_W, GRID_H);     // Crisp 1-bit Bayer monochrome pixel layer
const srcImg = new Image();

let ready = false;
const proxy = { p: 0 };

function makeOffscreen(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function luma(r, g, b) {
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

function nearestIndex(r, g, b, palette) {
  let best = 0;
  let bestD = Infinity;
  for (let i = 0; i < palette.length; i++) {
    const p = palette[i];
    const dr = r - p[0];
    const dg = g - p[1];
    const db = b - p[2];
    const d = dr * dr * 0.30 + dg * dg * 0.59 + db * db * 0.11;
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return best;
}

function hashCell(cx, cy) {
  const s = Math.sin(cx * 127.1 + cy * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

// Gentle midtone gamma lift used ONLY during ZX Spectrum palette quantization
// so dark teal/navy/olive circles map into vivid cyan/green/blue instead of flat black
function liftChannel(v) {
  return Math.min(255, Math.round(Math.pow(v / 255, 0.68) * 255));
}

// Quantize a source ImageData into ZX Spectrum-style cells with 2 colours per block
function buildAttributeBuffer(srcData, targetCanvas, cellSize, chaotic = false) {
  const outCtx = targetCanvas.getContext('2d');
  const out = outCtx.createImageData(GRID_W, GRID_H);
  const dst = out.data;

  const cols = Math.ceil(GRID_W / cellSize);
  const rows = Math.ceil(GRID_H / cellSize);

  for (let cy = 0; cy < rows; cy++) {
    for (let cx = 0; cx < cols; cx++) {
      const counts = new Int32Array(8);
      let lumSum = 0;
      let lumMin = 255;
      let lumMax = 0;
      let pxCount = 0;

      // Sample cell stats to pick dominant PAPER & INK attributes
      const x0 = cx * cellSize;
      const y0 = cy * cellSize;
      for (let py = 0; py < cellSize; py++) {
        const y = y0 + py;
        if (y >= GRID_H) continue;
        for (let px = 0; px < cellSize; px++) {
          const x = x0 + px;
          if (x >= GRID_W) continue;
          const idx = (y * GRID_W + x) * 4;
          const r = liftChannel(srcData[idx]);
          const g = liftChannel(srcData[idx + 1]);
          const b = liftChannel(srcData[idx + 2]);
          const l = luma(r, g, b);
          lumSum += l;
          if (l < lumMin) lumMin = l;
          if (l > lumMax) lumMax = l;

          const bayer = (BAYER_4[(y & 3) * 4 + (x & 3)] - 0.5) * (chaotic ? 26 : 38);
          const ci = nearestIndex(
            Math.max(0, Math.min(255, r + bayer)),
            Math.max(0, Math.min(255, g + bayer)),
            Math.max(0, Math.min(255, b + bayer)),
            ZX_NORMAL
          );
          counts[ci]++;
          pxCount++;
        }
      }

      const avgLum = lumSum / Math.max(1, pxCount);
      const contrast = lumMax - lumMin;
      const useBright = chaotic ? (contrast > 44 || hashCell(cx, cy) > 0.58) : avgLum > 128;
      const palette = useBright ? ZX_BRIGHT : ZX_NORMAL;

      // Pick two most frequent palette indices as PAPER & INK
      let inkIdx = 0;
      let paperIdx = 7;
      let first = -1;
      let second = -1;
      for (let i = 0; i < 8; i++) {
        if (counts[i] > first) {
          second = first;
          paperIdx = inkIdx;
          first = counts[i];
          inkIdx = i;
        } else if (counts[i] > second) {
          second = counts[i];
          paperIdx = i;
        }
      }

      if (second <= 0) paperIdx = inkIdx;

      // Heightened attribute clash mode: inject classic Spectrum boundary bleed
      // along high-contrast cells where 2+ shapes meet
      if (chaotic && contrast > 68) {
        const roll = hashCell(cx + 3.1, cy + 7.4);
        if (roll > 0.62) {
          // Spill a vibrant competing Spectrum hue (cyan, magenta, yellow, green)
          const clashHues = [3, 5, 6, 4, 2, 1];
          paperIdx = clashHues[Math.floor(hashCell(cx * 2, cy * 3) * clashHues.length)];
        }
        if (roll < 0.25) {
          inkIdx = 1; // Classic blue shadow bleed
        }
      }

      const cA = palette[inkIdx];
      const cB = palette[paperIdx];
      const lA = luma(cA[0], cA[1], cA[2]);
      const lB = luma(cB[0], cB[1], cB[2]);
      const inkCol = lA <= lB ? cA : cB;
      const paperCol = lA <= lB ? cB : cA;
      const threshBase = (lumMin + lumMax) * 0.5;

      for (let py = 0; py < cellSize; py++) {
        const y = y0 + py;
        if (y >= GRID_H) continue;
        for (let px = 0; px < cellSize; px++) {
          const x = x0 + px;
          if (x >= GRID_W) continue;
          const idx = (y * GRID_W + x) * 4;
          const r = liftChannel(srcData[idx]);
          const g = liftChannel(srcData[idx + 1]);
          const b = liftChannel(srcData[idx + 2]);
          const l = luma(r, g, b);
          const bayer = (BAYER_4[(y & 3) * 4 + (x & 3)] - 0.5) * (chaotic ? 42 : 52);

          let chosen;
          if (chaotic && contrast > 42) {
            const biased = l + bayer;
            chosen = biased < threshBase + (hashCell(cx, cy) - 0.5) * 35 ? inkCol : paperCol;
            dst[idx] = chosen[0];
            dst[idx + 1] = chosen[1];
            dst[idx + 2] = chosen[2];
          } else {
            chosen = l + bayer < threshBase ? inkCol : paperCol;
            dst[idx] = chosen[0];
            dst[idx + 1] = chosen[1];
            dst[idx + 2] = chosen[2];
          }
          dst[idx + 3] = 255;
        }
      }
    }
  }

  outCtx.putImageData(out, 0, 0);
}

function buildMonoBuffer(srcData) {
  const outCtx = monoCanvas.getContext('2d');
  const out = outCtx.createImageData(GRID_W, GRID_H);
  const dst = out.data;

  for (let y = 0; y < GRID_H; y++) {
    for (let x = 0; x < GRID_W; x++) {
      const idx = (y * GRID_W + x) * 4;
      const l = luma(srcData[idx], srcData[idx + 1], srcData[idx + 2]);
      const d = (BAYER_4[(y & 3) * 4 + (x & 3)] - 0.5) * 68;
      // High-contrast 1-bit phosphor bitmap
      const on = l + d > 118 ? 1 : 0;
      dst[idx] = on ? 242 : 16;
      dst[idx + 1] = on ? 244 : 18;
      dst[idx + 2] = on ? 236 : 26;
      dst[idx + 3] = 255;
    }
  }

  outCtx.putImageData(out, 0, 0);
}

function processSource() {
  const sampleCanvas = makeOffscreen(GRID_W, GRID_H);
  const sCtx = sampleCanvas.getContext('2d');
  sCtx.drawImage(srcImg, 0, 0, GRID_W, GRID_H);
  const srcData = sCtx.getImageData(0, 0, GRID_W, GRID_H).data;

  buildAttributeBuffer(srcData, messCanvas, CELL_SIZE, true);
  buildAttributeBuffer(srcData, clashCanvas, CELL_SIZE, false);
  buildAttributeBuffer(srcData, sub4Canvas, 4, false);
  buildMonoBuffer(srcData);

  ready = true;
  render();
}

function drawGridOverlay(w, h, stepCountX, stepCountY, alpha, color = '244,241,234', clipX = 0, clipW = w) {
  if (alpha <= 0.01 || clipW <= 0) return;
  ctx.save();
  ctx.beginPath();
  ctx.rect(clipX, 0, clipW, h);
  ctx.clip();

  ctx.strokeStyle = `rgba(${color}, ${alpha.toFixed(3)})`;
  ctx.lineWidth = 1;
  ctx.beginPath();
  const cw = w / stepCountX;
  const ch = h / stepCountY;
  for (let i = 1; i < stepCountX; i++) {
    const x = Math.round(i * cw) + 0.5;
    if (x < clipX || x > clipX + clipW) continue;
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
  }
  for (let j = 1; j < stepCountY; j++) {
    const y = Math.round(j * ch) + 0.5;
    ctx.moveTo(clipX, y);
    ctx.lineTo(clipX + clipW, y);
  }
  ctx.stroke();
  ctx.restore();
}

function drawScanlines(w, h, alpha) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.fillStyle = `rgba(0, 0, 0, ${alpha.toFixed(3)})`;
  for (let y = 0; y < h; y += 3) {
    ctx.fillRect(0, y, w, 1);
  }
  ctx.restore();
}

function resize() {
  const rect = wrap.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
  const w = Math.max(1, Math.round(rect.width * dpr));
  const h = Math.max(1, Math.round(rect.height * dpr));
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  render();
}

function smoothstep(a, b, x) {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

function render() {
  const p = Math.max(0, Math.min(1, proxy.p));
  const w = canvas.width;
  const h = canvas.height;
  if (w === 0 || h === 0) return;

  if (!ready) {
    ctx.fillStyle = '#0e1017';
    ctx.fillRect(0, 0, w, h);
    return;
  }

  // Stage choreography across p in [0..1]:
  // 0.00       : Full chunky 8x8 chaotic retro clash mess + bold grid + scanlines
  // 0.15..0.72 : Active split rebalance! Left side shows locked 1-bit pixel bitmap + 8x8 clash;
  //              right side shows refined 4x4 attribute cells blending into true image.
  // 0.72..1.00 : Full resolve into crystal-clear native photograph with zero grid/clash.

  ctx.clearRect(0, 0, w, h);

  if (p < 0.12) {
    const t = smoothstep(0.0, 0.12, p);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(messCanvas, 0, 0, w, h);

    // Subtle RGB phosphor horizontal shift for authentic messy retro CRT bleed
    ctx.save();
    ctx.globalAlpha = 0.22 * (1 - t);
    ctx.globalCompositeOperation = 'screen';
    ctx.drawImage(messCanvas, Math.round(w * 0.007), 0, w, h);
    ctx.restore();

    drawGridOverlay(w, h, 32, 20, 0.28 * (1 - t * 0.2), '255,255,255');
    drawScanlines(w, h, 0.22);
  } else if (p < 0.88) {
    // Re-balancing mid stage: sweep the crisp resolve boundary across the plate
    const sweep = smoothstep(0.14, 0.84, p);
    const splitX = Math.round(w * (0.28 + sweep * 0.44)); // sits right near center at p=0.5!
    const cellFade = 1 - smoothstep(0.55, 0.88, p);
    const trueMix = smoothstep(0.54, 0.88, p);

    // Left zone: sharp 1-bit monochrome bitmap re-balanced under 8x8 attribute colour cells
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, splitX, h);
    ctx.clip();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(monoCanvas, 0, 0, w, h);
    ctx.globalAlpha = 0.68;
    ctx.drawImage(clashCanvas, 0, 0, w, h);
    ctx.globalAlpha = 1;
    // Highlight the 8x8 cell borders crisply
    drawGridOverlay(w, h, 32, 20, 0.34, '45,226,230', 0, splitX);
    ctx.restore();

    // Right zone: refined 4x4 attribute layer softening into native high-res photograph
    ctx.save();
    ctx.beginPath();
    ctx.rect(splitX, 0, w - splitX, h);
    ctx.clip();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(sub4Canvas, 0, 0, w, h);
    if (trueMix > 0.01) {
      ctx.imageSmoothingEnabled = true;
      ctx.globalAlpha = trueMix;
      ctx.drawImage(srcImg, 0, 0, w, h);
      ctx.globalAlpha = 1;
    }
    // Fine monochrome detail reinforcement at midpoint
    const monoLift = Math.sin(sweep * Math.PI) * 0.24;
    if (monoLift > 0.01) {
      ctx.imageSmoothingEnabled = false;
      ctx.globalCompositeOperation = 'multiply';
      ctx.globalAlpha = monoLift;
      ctx.drawImage(monoCanvas, 0, 0, w, h);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
    }
    drawGridOverlay(w, h, 64, 40, 0.14 * cellFade, '244,241,234', splitX, w - splitX);
    ctx.restore();

    // Crisp luminous rebalance divider bar
    const barAlpha = smoothstep(0.12, 0.22, p) * (1 - smoothstep(0.80, 0.88, p));
    if (barAlpha > 0.01) {
      ctx.save();
      ctx.globalAlpha = barAlpha;
      const g = ctx.createLinearGradient(splitX - 24, 0, splitX + 24, 0);
      g.addColorStop(0, 'rgba(247, 37, 133, 0)');
      g.addColorStop(0.5, 'rgba(45, 226, 230, 0.24)');
      g.addColorStop(1, 'rgba(45, 226, 230, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(splitX - 24, 0, 48, h);

      ctx.fillStyle = '#2de2e6';
      ctx.fillRect(splitX - 1, 0, 2, h);
      ctx.restore();
    }

    drawScanlines(w, h, 0.14 * cellFade);
  } else {
    // Final resolve: clean crisp native photograph with subtle warm blend out of final cell pass
    const settle = smoothstep(0.88, 0.96, p);
    if (settle < 1) {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(sub4Canvas, 0, 0, w, h);
    }
    ctx.imageSmoothingEnabled = true;
    ctx.globalAlpha = settle;
    ctx.drawImage(srcImg, 0, 0, w, h);
    ctx.globalAlpha = 1;
  }

  updateUI(p);
}

function updateUI(p) {
  const bitmapPct = Math.round(18 + smoothstep(0.05, 0.88, p) * 82);
  const clashPct = Math.round((1 - smoothstep(0.08, 0.92, p)) * 100);

  valBitmap.textContent = `${bitmapPct}%`;
  valClash.textContent = `${clashPct}%`;
  meterBitmap.style.transform = `scaleX(${(bitmapPct / 100).toFixed(3)})`;
  meterClash.style.transform = `scaleX(${(clashPct / 100).toFixed(3)})`;
  readoutPct.textContent = `${Math.round(p * 100)}%`;

  if (p < 0.14) {
    readoutCell.textContent = '8×8 px';
    readoutState.textContent = 'Clashed';
    readoutColours.textContent = '2 / cell';
    metaMode.textContent = 'Mode: Bright ULA';
    chipLeft.style.opacity = '1';
    chipLeft.textContent = '8×8 Retro Clash';
    chipRight.style.opacity = '0';
  } else if (p < 0.86) {
    readoutCell.textContent = '8×8 → 4×4';
    readoutState.textContent = 'Balancing';
    readoutColours.textContent = '2 → 16';
    metaMode.textContent = 'Mode: Layer Split';
    chipLeft.style.opacity = '1';
    chipLeft.textContent = '8×8 Attr + 1-Bit';
    chipRight.style.opacity = '1';
    chipRight.textContent = '4×4 Refined';
  } else {
    readoutCell.textContent = '1×1 px';
    readoutState.textContent = 'Resolved';
    readoutColours.textContent = 'True RGB';
    metaMode.textContent = 'Mode: Native Plate';
    chipLeft.style.opacity = '0';
    chipRight.style.opacity = '1';
    chipRight.textContent = 'Full Resolution';
  }
}

srcImg.onload = () => {
  processSource();
};
srcImg.src = '/assets/abstract-07.jpg';

window.addEventListener('resize', resize);
resize();

const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

gsap.to(proxy, {
  p: 1,
  ease: 'none',
  scrollTrigger: {
    trigger: '#track',
    start: 'top top',
    end: 'bottom bottom',
    scrub: prefersReduced ? false : 0.65,
  },
  onUpdate: render,
});
