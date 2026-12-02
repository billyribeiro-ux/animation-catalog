/**
 * Film scratches and dust flickering on a 35mm archival frame.
 *
 * Scratches, dust specks, curved emulsion hairs and film grain are stepped at a quantized
 * celluloid frame rate using a deterministic hash of the frame index, while persistent
 * emulsion gouges wander slowly across the gate. Vignette, grain tile and graded footage
 * are pre-baked offscreen so every animation frame stays light on software rendering.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FILM_FPS = 18; // quantized celluloid refresh rate
const SCRATCH_COUNT = 7; // persistent vertical emulsion scratches drifting horizontally
const FLASH_SCRATCHES = 5; // transient single-frame scratches per film frame
const DUST_COUNT = 68; // specks, bright pinholes and tiny hairs per frame
const GATE_WEAVE = 2.6; // max px of mechanical gate jitter
const GRAIN_ALPHA = 0.22; // opacity of the shifting grain tile
const IMAGE_SRC = '/assets/depth-color.jpg';
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const counterEl = document.querySelector('[data-counter]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;

// Pre-baked offscreen canvases (zero allocations inside the frame loop).
const baseCanvas = document.createElement('canvas');
const baseCtx = baseCanvas.getContext('2d');
const vignetteCanvas = document.createElement('canvas');
const vignetteCtx = vignetteCanvas.getContext('2d');
const grainCanvas = document.createElement('canvas');
const grainCtx = grainCanvas.getContext('2d');

const sourceImg = new Image();
let imageReady = false;
let grainPattern = null;

// Deterministic fast hash for per-frame dust & scratch randomness.
function hash(n) {
  let x = (n | 0) * 1664525 + 1013904223;
  x ^= x >>> 13;
  x = Math.imul(x, 1274126177);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

// Persistent vertical scratches that wander horizontally like emulsion gate wear.
const scratches = Array.from({ length: SCRATCH_COUNT }, (_, i) => ({
  baseX: 0.08 + hash(i * 19 + 3) * 0.84,
  driftAmp: 0.012 + hash(i * 19 + 7) * 0.028,
  driftFreq: 0.45 + hash(i * 19 + 11) * 0.9,
  phase: hash(i * 19 + 17) * Math.PI * 2,
  width: 0.7 + hash(i * 19 + 23) * 1.4,
  bright: i % 3 !== 0,
  alpha: 0.28 + hash(i * 19 + 29) * 0.42,
}));

function buildGrainTile() {
  const size = 160;
  grainCanvas.width = size;
  grainCanvas.height = size;
  const imgData = grainCtx.createImageData(size, size);
  const data = imgData.data;
  for (let i = 0; i < size * size; i++) {
    const v = Math.floor(hash(i * 7 + 91) * 255);
    const p = i * 4;
    data[p] = v;
    data[p + 1] = Math.min(255, v * 0.96);
    data[p + 2] = Math.min(255, v * 0.86);
    data[p + 3] = 255;
  }
  grainCtx.putImageData(imgData, 0, 0);
  grainPattern = ctx.createPattern(grainCanvas, 'repeat');
}

function bakeBase() {
  const bw = Math.max(1, Math.round(width));
  const bh = Math.max(1, Math.round(height));
  baseCanvas.width = bw;
  baseCanvas.height = bh;

  baseCtx.fillStyle = '#1b1611';
  baseCtx.fillRect(0, 0, bw, bh);

  if (imageReady) {
    const scale = Math.max(bw / sourceImg.naturalWidth, bh / sourceImg.naturalHeight) * 1.03;
    const dw = sourceImg.naturalWidth * scale;
    const dh = sourceImg.naturalHeight * scale;
    baseCtx.drawImage(sourceImg, (bw - dw) * 0.5, (bh - dh) * 0.5, dw, dh);
  } else {
    const grad = baseCtx.createLinearGradient(0, 0, bw, bh);
    grad.addColorStop(0, '#3e3226');
    grad.addColorStop(0.55, '#6b553f');
    grad.addColorStop(1, '#1d1610');
    baseCtx.fillStyle = grad;
    baseCtx.fillRect(0, 0, bw, bh);
  }

  // Warm archival silver-sepia grade baked once into baseCanvas.
  baseCtx.save();
  baseCtx.globalCompositeOperation = 'saturation';
  baseCtx.fillStyle = 'hsl(34, 28%, 50%)';
  baseCtx.fillRect(0, 0, bw, bh);
  baseCtx.globalCompositeOperation = 'multiply';
  baseCtx.fillStyle = '#e8d7bc';
  baseCtx.fillRect(0, 0, bw, bh);
  baseCtx.globalCompositeOperation = 'screen';
  baseCtx.fillStyle = 'rgba(42, 29, 18, 0.35)';
  baseCtx.fillRect(0, 0, bw, bh);
  baseCtx.restore();
}

function bakeVignette() {
  const vw = Math.max(1, Math.round(width));
  const vh = Math.max(1, Math.round(height));
  vignetteCanvas.width = vw;
  vignetteCanvas.height = vh;
  vignetteCtx.clearRect(0, 0, vw, vh);

  const r = Math.hypot(vw * 0.5, vh * 0.5);
  const grad = vignetteCtx.createRadialGradient(vw * 0.5, vh * 0.5, r * 0.38, vw * 0.5, vh * 0.5, r * 1.02);
  grad.addColorStop(0, 'rgba(12, 9, 6, 0)');
  grad.addColorStop(0.72, 'rgba(12, 9, 6, 0.32)');
  grad.addColorStop(1, 'rgba(7, 5, 3, 0.88)');
  vignetteCtx.fillStyle = grad;
  vignetteCtx.fillRect(0, 0, vw, vh);

  // Subtle 35mm sprocket edge strips on far left and right.
  const railW = Math.max(18, Math.round(vw * 0.022));
  vignetteCtx.fillStyle = 'rgba(8, 6, 4, 0.92)';
  vignetteCtx.fillRect(0, 0, railW, vh);
  vignetteCtx.fillRect(vw - railW, 0, railW, vh);
  const holeW = Math.round(railW * 0.46);
  const holeH = Math.round(holeW * 1.35);
  const step = Math.round(holeH * 2.15);
  vignetteCtx.fillStyle = 'rgba(232, 212, 182, 0.14)';
  for (let y = 10; y < vh; y += step) {
    vignetteCtx.fillRect((railW - holeW) * 0.5, y, holeW, holeH);
    vignetteCtx.fillRect(vw - railW + (railW - holeW) * 0.5, y, holeW, holeH);
  }
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  bakeBase();
  bakeVignette();
}

function render(nowSec) {
  const frameIndex = Math.floor(nowSec * FILM_FPS) + 1;
  const seed = frameIndex * 997;

  // Mechanical gate weave + subtle emulsion brightness flutter.
  const weaveX = (hash(seed + 1) - 0.5) * 2 * GATE_WEAVE;
  const weaveY = (hash(seed + 2) - 0.5) * 2 * GATE_WEAVE;
  const exposure = 0.93 + hash(seed + 3) * 0.14;

  ctx.globalAlpha = 1;
  ctx.fillStyle = '#0d0b09';
  ctx.fillRect(0, 0, width, height);

  ctx.drawImage(baseCanvas, weaveX, weaveY, width, height);

  // Subtle warm exposure variation per film frame.
  if (exposure < 1) {
    ctx.fillStyle = `rgba(12, 8, 5, ${(1 - exposure) * 1.4})`;
    ctx.fillRect(0, 0, width, height);
  } else {
    ctx.fillStyle = `rgba(255, 232, 194, ${(exposure - 1) * 0.7})`;
    ctx.fillRect(0, 0, width, height);
  }

  // 1. Persistent vertical emulsion scratches drifting across the gate.
  for (let i = 0; i < scratches.length; i++) {
    const s = scratches[i];
    if (hash(seed + i * 13 + 50) < 0.14) continue; // brief drop-out
    const jitter = (hash(seed + i * 13 + 51) - 0.5) * 6;
    const x =
      (s.baseX + Math.sin(nowSec * s.driftFreq + s.phase) * s.driftAmp) * width + jitter;
    const segTop = hash(seed + i * 13 + 52) < 0.35 ? hash(seed + i * 13 + 53) * height * 0.3 : 0;
    const segBot =
      hash(seed + i * 13 + 54) < 0.35 ? height * (0.68 + hash(seed + i * 13 + 55) * 0.32) : height;
    const flicker = 0.55 + hash(seed + i * 13 + 56) * 0.45;

    ctx.strokeStyle = s.bright
      ? `rgba(252, 240, 218, ${s.alpha * flicker})`
      : `rgba(18, 13, 9, ${s.alpha * flicker * 1.15})`;
    ctx.lineWidth = s.width;
    ctx.beginPath();
    ctx.moveTo(x, segTop);
    ctx.quadraticCurveTo(x + (hash(seed + i * 13 + 57) - 0.5) * 4, (segTop + segBot) * 0.5, x + (hash(seed + i * 13 + 58) - 0.5) * 3, segBot);
    ctx.stroke();
  }

  // 2. Transient sharp vertical flash scratches that appear for a single frame.
  for (let i = 0; i < FLASH_SCRATCHES; i++) {
    const k = seed + 300 + i * 17;
    if (hash(k) < 0.22) continue;
    const x = (0.06 + hash(k + 1) * 0.88) * width;
    const y0 = hash(k + 2) * height * 0.55;
    const len = height * (0.25 + hash(k + 3) * 0.72);
    const bright = hash(k + 4) > 0.35;
    ctx.strokeStyle = bright
      ? `rgba(255, 246, 228, ${0.42 + hash(k + 5) * 0.45})`
      : `rgba(12, 9, 6, ${0.45 + hash(k + 5) * 0.4})`;
    ctx.lineWidth = 0.8 + hash(k + 6) * 1.9;
    ctx.beginPath();
    ctx.moveTo(x, y0);
    ctx.lineTo(x + (hash(k + 7) - 0.5) * 3.5, Math.min(height, y0 + len));
    ctx.stroke();
  }

  // 3. Dust flecks, bright emulsion pinholes and tiny curved studio hairs.
  for (let i = 0; i < DUST_COUNT; i++) {
    const k = seed + 600 + i * 11;
    const x = (0.04 + hash(k) * 0.92) * width;
    const y = (0.04 + hash(k + 1) * 0.92) * height;
    const kind = hash(k + 2);
    const alpha = 0.32 + hash(k + 3) * 0.55;

    if (kind < 0.18) {
      // Curved lint hair.
      const len = 10 + hash(k + 4) * 26;
      const ang = hash(k + 5) * Math.PI * 2;
      const bend = (hash(k + 6) - 0.5) * 14;
      const ex = x + Math.cos(ang) * len;
      const ey = y + Math.sin(ang) * len;
      ctx.strokeStyle =
        hash(k + 7) > 0.45 ? `rgba(250, 238, 216, ${alpha})` : `rgba(16, 12, 8, ${alpha})`;
      ctx.lineWidth = 0.8 + hash(k + 8) * 1.1;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo((x + ex) * 0.5 + bend, (y + ey) * 0.5 - bend, ex, ey);
      ctx.stroke();
    } else if (kind < 0.62) {
      // Bright pinhole or white dust speck.
      const rx = 1 + hash(k + 4) * 2.8;
      const ry = 0.8 + hash(k + 5) * 2.2;
      ctx.fillStyle = `rgba(255, 244, 224, ${alpha})`;
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, hash(k + 6) * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Dark carbon dust blot.
      const r = 1.2 + hash(k + 4) * 3.4;
      ctx.fillStyle = `rgba(16, 11, 8, ${alpha * 0.95})`;
      ctx.beginPath();
      ctx.ellipse(x, y, r, r * (0.55 + hash(k + 5) * 0.5), hash(k + 6) * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 4. Periodic top-right reel changeover cue mark ("cigarette burn").
  if (frameIndex % 22 < 5) {
    const cx = width * 0.915;
    const cy = height * 0.135;
    const r = Math.max(10, Math.min(width, height) * 0.017);
    ctx.strokeStyle = 'rgba(255, 240, 212, 0.72)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(18, 12, 8, 0.55)';
    ctx.fill();
  }

  // 5. Shifting pre-baked film grain overlay.
  if (grainPattern) {
    const gx = Math.floor(hash(seed + 911) * 160);
    const gy = Math.floor(hash(seed + 912) * 160);
    ctx.save();
    ctx.globalAlpha = GRAIN_ALPHA;
    ctx.globalCompositeOperation = 'overlay';
    ctx.translate(-gx, -gy);
    ctx.fillStyle = grainPattern;
    ctx.fillRect(gx, gy, width + 160, height + 160);
    ctx.restore();
  }

  // 6. Pre-baked vignette and 35mm sprocket edge frame.
  ctx.globalAlpha = 1;
  ctx.drawImage(vignetteCanvas, 0, 0, width, height);

  if (counterEl) {
    counterEl.innerHTML = `REEL 04 · <b>FR ${String(frameIndex % 10000).padStart(4, '0')}</b>`;
  }
}

buildGrainTile();
new ResizeObserver(layout).observe(hero);
layout();

sourceImg.onload = () => {
  imageReady = true;
  bakeBase();
  render(performance.now() / 1000);
};
sourceImg.src = IMAGE_SRC;

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
render(0);
requestAnimationFrame(frame);
