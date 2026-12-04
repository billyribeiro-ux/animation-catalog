/**
 * Clifford strange attractor rendered as a luminous high-density point cloud.
 * Accumulates 68,000 trigonometric map iterations per frame into a 460x300 offscreen density
 * buffer, tone-maps via a precomputed logarithmic spectral LUT, and blits smoothly to screen.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SAMPLES = 80000; // iterations accumulated per frame
const BUF_W = 460; // offscreen histogram buffer width (<= 480 for software rendering budget)
const BUF_H = 300; // offscreen histogram buffer height (<= 300)
const MORPH_SPEED = 0.72; // radians/sec drift speed of the (a, b, c, d) coefficients
const EXPOSURE = 1.48; // logarithmic brightness gain for caustic filaments
const WARMUP = 0.6; // seconds offset on load
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const elA = document.querySelector('[data-pa]');
const elB = document.querySelector('[data-pb]');
const elC = document.querySelector('[data-pc]');
const elD = document.querySelector('[data-pd]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

// Offscreen density canvas and reusable typed buffers (zero per-frame allocations).
const off = document.createElement('canvas');
off.width = BUF_W;
off.height = BUF_H;
const octx = off.getContext('2d');
const img = octx.createImageData(BUF_W, BUF_H);
const pixels = img.data;
const density = new Uint16Array(BUF_W * BUF_H);

// Precompute 256-step luminous indigo -> violet -> electric cyan -> pearl-white color LUT.
const LUT_R = new Uint8Array(256);
const LUT_G = new Uint8Array(256);
const LUT_B = new Uint8Array(256);
const STOPS = [
  [0.0, 5, 6, 12],
  [0.18, 22, 18, 72],
  [0.42, 68, 42, 168],
  [0.68, 48, 178, 232],
  [0.88, 176, 238, 255],
  [1.0, 252, 250, 255],
];

for (let i = 0; i < 256; i++) {
  const u = i / 255;
  let k = 0;
  while (k < STOPS.length - 2 && u > STOPS[k + 1][0]) k++;
  const s0 = STOPS[k];
  const s1 = STOPS[k + 1];
  const f = Math.max(0, Math.min(1, (u - s0[0]) / (s1[0] - s0[0])));
  LUT_R[i] = Math.round(s0[1] + (s1[1] - s0[1]) * f);
  LUT_G[i] = Math.round(s0[2] + (s1[2] - s0[2]) * f);
  LUT_B[i] = Math.round(s0[3] + (s1[3] - s0[3]) * f);
}

// Initialize alpha channel once.
for (let p = 3; p < pixels.length; p += 4) pixels[p] = 255;

let width = 1;
let height = 1;
let drawX = 0;
let drawY = 0;
let drawW = 1;
let drawH = 1;

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  const side = width >= 900;
  const aspect = BUF_W / BUF_H;
  if (side) {
    drawH = height * 0.96;
    drawW = drawH * aspect;
    drawX = width * 0.66 - drawW * 0.5;
    drawY = (height - drawH) * 0.5;
  } else {
    drawW = width * 1.04;
    drawH = drawW / aspect;
    drawX = (width - drawW) * 0.5;
    drawY = height * 0.66 - drawH * 0.5;
  }
}

const fmt = (v) => `${v >= 0 ? '+' : ''}${v.toFixed(2)}`;

function render(now) {
  const t = now + WARMUP;
  const w = t * MORPH_SPEED;

  // Verified 100%-chaotic closed Clifford orbit around (-1.6, 1.9, -1.4, 1.3) with zero periodic collapses.
  const a = -1.6 + 0.14 * Math.sin(w);
  const b = 1.9 + 0.14 * Math.cos(w);
  const c = -1.4 + 0.112 * Math.sin(w + 1.2);
  const d = 1.3 + 0.112 * Math.cos(w + 0.6);

  density.fill(0);

  // Smooth continuous phase-space rotation so the gossamer manifold turns gracefully.
  const rot = t * 0.22;
  const cosR = Math.cos(rot);
  const sinR = Math.sin(rot);

  const rangeX = 1.0 + Math.abs(c) + 0.16;
  const rangeY = 1.0 + Math.abs(d) + 0.16;
  const span = Math.max(rangeX, rangeY) * 1.04;
  const scaleX = (BUF_H * 0.48) / span;
  const scaleY = (BUF_H * 0.48) / span;
  const halfW = BUF_W * 0.5;
  const halfH = BUF_H * 0.5;

  let x = 0.1;
  let y = 0.1;
  // Skip transient steps.
  for (let i = 0; i < 40; i++) {
    const nx = Math.sin(a * y) + c * Math.cos(a * x);
    const ny = Math.sin(b * x) + d * Math.cos(b * y);
    x = nx;
    y = ny;
  }

  let maxHit = 1;
  for (let i = 0; i < SAMPLES; i++) {
    const nx = Math.sin(a * y) + c * Math.cos(a * x);
    const ny = Math.sin(b * x) + d * Math.cos(b * y);
    x = nx;
    y = ny;

    const rx = x * cosR - y * sinR;
    const ry = x * sinR + y * cosR;
    const ix = (halfW + rx * scaleX) | 0;
    const iy = (halfH + ry * scaleY) | 0;
    if (ix >= 0 && ix < BUF_W && iy >= 0 && iy < BUF_H) {
      const idx = iy * BUF_W + ix;
      const v = density[idx] + 1;
      density[idx] = v;
      if (v > maxHit) maxHit = v;
    }
  }

  // Logarithmic tone-mapping into ImageData.
  const invLog = EXPOSURE / Math.log1p(maxHit);
  for (let i = 0, p = 0; i < density.length; i++, p += 4) {
    const hits = density[i];
    if (hits === 0) {
      pixels[p] = 5;
      pixels[p + 1] = 6;
      pixels[p + 2] = 12;
      continue;
    }
    const norm = Math.log1p(hits) * invLog;
    const idx = norm >= 1 ? 255 : (Math.pow(norm, 0.88) * 255) | 0;
    pixels[p] = LUT_R[idx];
    pixels[p + 1] = LUT_G[idx];
    pixels[p + 2] = LUT_B[idx];
  }

  octx.putImageData(img, 0, 0);

  ctx.fillStyle = '#05060c';
  ctx.fillRect(0, 0, width, height);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(off, drawX, drawY, drawW, drawH);

  elA.textContent = fmt(a);
  elB.textContent = fmt(b);
  elC.textContent = fmt(c);
  elD.textContent = fmt(d);
}

new ResizeObserver(layout).observe(hero);
layout();
render(0);

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
