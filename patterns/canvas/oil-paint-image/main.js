/**
 * Impasto oil paint renderer on 2D canvas.
 *
 * Samples a photograph onto a compact buffer, computes a smoothed Sobel gradient field, and
 * orients curved hog-bristle brushstrokes tangentially along image contours. Three passes
 * (broad underpainting, mid-impasto body strokes, and edge-weighted detail highlights) paint
 * incrementally onto an offscreen canvas with raised bristle grooves and top-ridge catchlights.
 */

// --- Tunables ---------------------------------------------------------------------------------
const IMAGE_SRC = '/assets/depth-color.jpg'; // source landscape painted in directional oil strokes
const STROKE_COUNT = 2200; // total brushstrokes laid down per cycle
const PAINT_DURATION = 4.4; // seconds to complete all three impasto passes
const HOLD_DURATION = 2.4; // seconds to hold the completed canvas before re-priming
const WARMUP = 0.25; // seconds already painted when the page opens
const BRISTLE_LINES = 4; // parallel hog-bristle ridges scored into each stroke
const GROUND_COLOR = '#1d1814'; // burnt-umber toned linen under-ground
// ---------------------------------------------------------------------------------------------

const LOOP = PAINT_DURATION + HOLD_DURATION;

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d', { alpha: false });
const passOut = document.querySelector('[data-pass]');
const strokesOut = document.querySelector('[data-strokes]');

const sampleCanvas = document.createElement('canvas');
const sampleCtx = sampleCanvas.getContext('2d', { willReadFrequently: true });
const linenCanvas = document.createElement('canvas');
const linenCtx = linenCanvas.getContext('2d');
const oilCanvas = document.createElement('canvas');
const oilCtx = oilCanvas.getContext('2d');

const img = new Image();
img.decoding = 'async';
img.src = IMAGE_SRC;

let width = 1;
let height = 1;
let scale = 1;
let strokes = [];
let drawnCount = 0;
let ready = false;
let startMs = performance.now();

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const rgb = (r, g, b) => `rgb(${clamp(Math.round(r), 0, 255)},${clamp(Math.round(g), 0, 255)},${clamp(Math.round(b), 0, 255)})`;

function bakeLinen() {
  linenCanvas.width = width;
  linenCanvas.height = height;
  const g = linenCtx;
  g.fillStyle = GROUND_COLOR;
  g.fillRect(0, 0, width, height);

  g.fillStyle = 'rgba(255, 238, 210, 0.05)';
  for (let y = 0; y < height; y += 4) {
    g.fillRect(0, y, width, 1);
  }
  g.fillStyle = 'rgba(0, 0, 0, 0.16)';
  for (let x = 0; x < width; x += 4) {
    g.fillRect(x, 0, 1, height);
  }
}

function resetOilLayer() {
  oilCanvas.width = width;
  oilCanvas.height = height;
  oilCtx.drawImage(linenCanvas, 0, 0);
  drawnCount = 0;
}

function buildStrokes() {
  if (!img.naturalWidth || !img.naturalHeight) return;

  const sw = 220;
  const sh = Math.max(96, Math.round(sw * (height / width)));
  sampleCanvas.width = sw;
  sampleCanvas.height = sh;

  const imgRatio = img.naturalWidth / img.naturalHeight;
  const viewRatio = sw / sh;
  let cx = 0;
  let cy = 0;
  let cw = img.naturalWidth;
  let ch = img.naturalHeight;
  if (imgRatio > viewRatio) {
    cw = img.naturalHeight * viewRatio;
    cx = (img.naturalWidth - cw) * 0.5;
  } else {
    ch = img.naturalWidth / viewRatio;
    cy = (img.naturalHeight - ch) * 0.5;
  }
  sampleCtx.drawImage(img, cx, cy, cw, ch, 0, 0, sw, sh);
  const pixels = sampleCtx.getImageData(0, 0, sw, sh).data;

  const luma = new Float32Array(sw * sh);
  for (let i = 0; i < sw * sh; i++) {
    const off = i << 2;
    luma[i] = (0.299 * pixels[off] + 0.587 * pixels[off + 1] + 0.114 * pixels[off + 2]) / 255;
  }

  const gxBuf = new Float32Array(sw * sh);
  const gyBuf = new Float32Array(sw * sh);
  const magBuf = new Float32Array(sw * sh);

  for (let y = 1; y < sh - 1; y++) {
    for (let x = 1; x < sw - 1; x++) {
      const i = y * sw + x;
      const gx =
        -luma[i - sw - 1] + luma[i - sw + 1]
        - 2 * luma[i - 1] + 2 * luma[i + 1]
        - luma[i + sw - 1] + luma[i + sw + 1];
      const gy =
        -luma[i - sw - 1] - 2 * luma[i - sw] - luma[i - sw + 1]
        + luma[i + sw - 1] + 2 * luma[i + sw] + luma[i + sw + 1];
      gxBuf[i] = gx;
      gyBuf[i] = gy;
      magBuf[i] = Math.hypot(gx, gy);
    }
  }

  let seed = 6151;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };

  strokes = new Array(STROKE_COUNT);
  const pass1End = Math.floor(STROKE_COUNT * 0.3);
  const pass2End = Math.floor(STROKE_COUNT * 0.66);

  for (let i = 0; i < STROKE_COUNT; i++) {
    let rx, ry, len, thick;

    if (i < pass1End) {
      // Pass 1: Bold expressive blocking-in sweeping left to right across dark linen.
      const f = i / pass1End;
      rx = clamp(f * 0.94 + 0.03 + (rand() - 0.5) * 0.16, 0.01, 0.99);
      ry = clamp(0.02 + rand() * 0.96, 0.01, 0.99);
      len = (54 + rand() * 34) * scale;
      thick = (19 + rand() * 9) * scale;
    } else if (i < pass2End) {
      // Pass 2: Medium directional body impasto building ridges and creamy sky bands.
      const f = (i - pass1End) / (pass2End - pass1End);
      rx = clamp(f * 0.94 + 0.03 + (rand() - 0.5) * 0.2, 0.01, 0.99);
      ry = clamp(0.02 + rand() * 0.96, 0.01, 0.99);
      len = (30 + rand() * 22) * scale;
      thick = (10 + rand() * 6.5) * scale;
    } else {
      // Pass 3: Crisp contour detail strokes biased toward higher gradient ridges.
      let bestRx = rand();
      let bestRy = rand();
      let bestMag = -1;
      for (let t = 0; t < 3; t++) {
        const tx = 0.01 + rand() * 0.98;
        const ty = 0.01 + rand() * 0.98;
        const m = magBuf[Math.floor(ty * (sh - 2) + 1) * sw + Math.floor(tx * (sw - 2) + 1)];
        if (m > bestMag) {
          bestMag = m;
          bestRx = tx;
          bestRy = ty;
        }
      }
      rx = bestRx;
      ry = bestRy;
      len = (16 + rand() * 14) * scale;
      thick = (4.8 + rand() * 3.8) * scale;
    }

    const px = clamp(Math.floor(rx * sw), 1, sw - 2);
    const py = clamp(Math.floor(ry * sh), 1, sh - 2);
    const idx = py * sw + px;
    const off = idx << 2;

    let sgx = 0;
    let sgy = 0;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const ni = (py + dy) * sw + (px + dx);
        sgx += gxBuf[ni];
        sgy += gyBuf[ni];
      }
    }
    const mag = Math.hypot(sgx, sgy);
    const angle = mag > 0.12
      ? Math.atan2(sgy, sgx) + Math.PI * 0.5 + (rand() - 0.5) * 0.22
      : -0.18 + Math.sin(rx * Math.PI * 2) * 0.22 + (rand() - 0.5) * 0.2;

    const r0 = pixels[off];
    const g0 = pixels[off + 1];
    const b0 = pixels[off + 2];
    const avg = (r0 + g0 + b0) / 3;
    const shift = (rand() - 0.5) * 18;
    const r = avg + (r0 - avg) * 1.24 + shift;
    const g = avg + (g0 - avg) * 1.24 + shift * 0.85;
    const b = avg + (b0 - avg) * 1.24 + shift * 0.7;

    // Bright sky tones take softer impasto relief shadows than deep mountain ridges.
    const shadowMul = avg > 150 ? 0.78 : 0.62;
    const grooveDrop = avg > 150 ? 16 : 24;

    strokes[i] = {
      x: rx * width,
      y: ry * height,
      len,
      thick,
      angle,
      curve: (rand() - 0.5) * thick * 0.85,
      base: rgb(r, g, b),
      shadow: rgb(r * shadowMul, g * shadowMul, b * shadowMul),
      ridgeHi: rgb(r + 32, g + 30, b + 24),
      ridgeLo: rgb(r - grooveDrop, g - grooveDrop, b - grooveDrop),
      gloss: `rgba(${clamp(Math.round(r + 60), 0, 255)},${clamp(Math.round(g + 56), 0, 255)},${clamp(Math.round(b + 48), 0, 255)},0.42)`,
    };
  }

  resetOilLayer();
  ready = true;
}

function paintOilStroke(targetCtx, s) {
  const half = s.len * 0.5;
  targetCtx.save();
  targetCtx.translate(s.x, s.y);
  targetCtx.rotate(s.angle);
  targetCtx.lineCap = 'round';

  targetCtx.strokeStyle = s.shadow;
  targetCtx.lineWidth = s.thick * 1.04;
  targetCtx.beginPath();
  targetCtx.moveTo(-half + 1, 1.6);
  targetCtx.quadraticCurveTo(0, s.curve + 1.6, half + 1, 1.6);
  targetCtx.stroke();

  targetCtx.strokeStyle = s.base;
  targetCtx.lineWidth = s.thick;
  targetCtx.beginPath();
  targetCtx.moveTo(-half, 0);
  targetCtx.quadraticCurveTo(0, s.curve, half, 0);
  targetCtx.stroke();

  const bristleWidth = Math.max(0.9, s.thick / (BRISTLE_LINES * 1.65));
  for (let b = 0; b < BRISTLE_LINES; b++) {
    const t = (b / Math.max(1, BRISTLE_LINES - 1)) - 0.5;
    const oy = t * s.thick * 0.68;
    targetCtx.strokeStyle = b % 2 === 0 ? s.ridgeHi : s.ridgeLo;
    targetCtx.lineWidth = bristleWidth;
    targetCtx.beginPath();
    targetCtx.moveTo(-half * 0.9, oy);
    targetCtx.quadraticCurveTo(0, s.curve + oy, half * 0.9, oy);
    targetCtx.stroke();
  }

  targetCtx.strokeStyle = s.gloss;
  targetCtx.lineWidth = Math.max(0.9, s.thick * 0.16);
  const topY = -s.thick * 0.34;
  targetCtx.beginPath();
  targetCtx.moveTo(-half * 0.72, topY);
  targetCtx.quadraticCurveTo(0, s.curve + topY, half * 0.72, topY);
  targetCtx.stroke();

  targetCtx.restore();
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  scale = Math.max(0.7, Math.min(1.25, Math.min(width / 1280, height / 720)));

  bakeLinen();
  if (img.naturalWidth) {
    buildStrokes();
    render((performance.now() - startMs) / 1000);
  }
}

function render(now) {
  if (!ready) {
    ctx.drawImage(linenCanvas, 0, 0);
    return;
  }

  const t = (now + WARMUP) % LOOP;
  const u = Math.min(1, t / PAINT_DURATION);
  const targetCount = Math.min(STROKE_COUNT, Math.floor(u * STROKE_COUNT));

  if (targetCount < drawnCount) {
    resetOilLayer();
  }

  for (let i = drawnCount; i < targetCount; i++) {
    paintOilStroke(oilCtx, strokes[i]);
  }
  drawnCount = targetCount;

  ctx.drawImage(oilCanvas, 0, 0);

  const label = u < 0.32 ? 'Underpainting' : u < 0.68 ? 'Body Impasto' : 'Contour Detail';
  passOut.textContent = label;
  strokesOut.textContent = `${String(drawnCount).padStart(4, '0')} / ${String(STROKE_COUNT).padStart(4, '0')}`;
}

img.addEventListener('load', () => {
  startMs = performance.now();
  buildStrokes();
  render(0);
});
if (img.complete && img.naturalWidth) {
  buildStrokes();
}

new ResizeObserver(layout).observe(hero);
layout();

function frame(now) {
  render((now - startMs) / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
