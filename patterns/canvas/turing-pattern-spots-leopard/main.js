/**
 * Turing Pattern Spots & Leopard: Gray-Scott reaction-diffusion on a 184x112 grid with a
 * spatial feed/kill gradient and organic symmetry-breaking seeds that grow authentic feline
 * rosettes in the upper-left zone and sinuous stripes toward the lower-right domain.
 */

// --- Tunables ---------------------------------------------------------------------------------
const GRID_W = 184; // simulation columns (scaled up smoothly onto full viewport)
const GRID_H = 112; // simulation rows
const DIFF_U = 0.2097; // activator diffusion rate
const DIFF_V = 0.105; // inhibitor diffusion rate
const FEED_MIN = 0.029; // upper-left feed rate favoring splitting leopard spots & rosettes
const FEED_MAX = 0.044; // lower-right feed rate favoring organic labyrinthine stripes
const KILL_SPOTS = 0.0622; // kill rate in the spotted rosette zone
const KILL_STRIPES = 0.0602; // kill rate in the striped zone
const STEPS_PER_SEC = 620; // reaction-diffusion iterations advanced per wall-clock second
const WARMUP_STEPS = 1280; // pre-simulated steps so mature organic spots & stripes appear on load
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const stepsEl = document.querySelector('[data-steps]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const simCanvas = document.createElement('canvas');
simCanvas.width = GRID_W;
simCanvas.height = GRID_H;
const sctx = simCanvas.getContext('2d');
const imgData = sctx.createImageData(GRID_W, GRID_H);
const pixels = imgData.data;

const total = GRID_W * GRID_H;
let uA = new Float32Array(total);
let vA = new Float32Array(total);
let uB = new Float32Array(total);
let vB = new Float32Array(total);
const feedMap = new Float32Array(total);
const killMap = new Float32Array(total);

let seed = 317;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

// Build smooth spatial morphogen gradient with subtle organic micro-variation to avoid grid axes.
for (let y = 0; y < GRID_H; y++) {
  const ny = y / (GRID_H - 1);
  for (let x = 0; x < GRID_W; x++) {
    const nx = x / (GRID_W - 1);
    const wave = 0.06 * Math.sin(nx * 5.2 + ny * 3.1) * Math.cos(ny * 4.7 - nx * 2.3);
    const blend = Math.max(0, Math.min(1, nx * 0.58 + ny * 0.58 - 0.14 + wave));
    const idx = y * GRID_W + x;
    feedMap[idx] = FEED_MIN + (FEED_MAX - FEED_MIN) * blend;
    killMap[idx] = KILL_SPOTS + (KILL_STRIPES - KILL_SPOTS) * blend;
  }
}

// Precompute 256-step leopard pelt LUT: ivory coat -> tawny gold -> dark espresso ring -> amber rosette core.
const lutR = new Uint8Array(256);
const lutG = new Uint8Array(256);
const lutB = new Uint8Array(256);
const stops = [
  [0.0, 240, 222, 184],
  [0.26, 226, 186, 120],
  [0.44, 194, 130, 52],
  [0.6, 36, 22, 13],
  [0.76, 24, 15, 9],
  [0.9, 126, 68, 25],
  [1.0, 174, 108, 42],
];
for (let i = 0; i < 256; i++) {
  const t = i / 255;
  let k = 0;
  while (k < stops.length - 2 && t > stops[k + 1][0]) k++;
  const a = stops[k];
  const b = stops[k + 1];
  const f = (t - a[0]) / Math.max(0.0001, b[0] - a[0]);
  lutR[i] = Math.round(a[1] + (b[1] - a[1]) * f);
  lutG[i] = Math.round(a[2] + (b[2] - a[2]) * f);
  lutB[i] = Math.round(a[3] + (b[3] - a[3]) * f);
}

function dropAsymmetricSeed(cx, cy, radius) {
  const r = Math.ceil(radius);
  for (let dy = -r; dy <= r; dy++) {
    const py = (cy + dy + GRID_H) % GRID_H;
    for (let dx = -r; dx <= r; dx++) {
      const dist = Math.hypot(dx * (0.85 + rand() * 0.35), dy * (0.85 + rand() * 0.35));
      if (dist > radius) continue;
      const px = (cx + dx + GRID_W) % GRID_W;
      const idx = py * GRID_W + px;
      uA[idx] = 0.45 + rand() * 0.14;
      vA[idx] = 0.22 + rand() * 0.16;
    }
  }
}

let totalSteps = 0;
let stepCarry = 0;
let lastMs = 0;
let width = 1280;
let height = 720;

function resetField() {
  seed = 317;
  totalSteps = 0;
  for (let i = 0; i < total; i++) {
    uA[i] = 1 - rand() * 0.015;
    vA[i] = rand() * 0.01;
  }
  // Scatter organic irregular nucleation spots across the canvas so symmetry breaks immediately.
  for (let i = 0; i < 42; i++) {
    const cx = Math.floor(rand() * GRID_W);
    const cy = Math.floor(rand() * GRID_H);
    const radius = 1.6 + rand() * 2.2;
    dropAsymmetricSeed(cx, cy, radius);
  }
  simulate(WARMUP_STEPS);
}

function simulate(iterations) {
  const w = GRID_W;
  const h = GRID_H;
  for (let iter = 0; iter < iterations; iter++) {
    for (let y = 0; y < h; y++) {
      const ym = y === 0 ? h - 1 : y - 1;
      const yp = y === h - 1 ? 0 : y + 1;
      const row = y * w;
      const rowM = ym * w;
      const rowP = yp * w;
      for (let x = 0; x < w; x++) {
        const xm = x === 0 ? w - 1 : x - 1;
        const xp = x === w - 1 ? 0 : x + 1;
        const idx = row + x;
        const u = uA[idx];
        const v = vA[idx];

        // Isotropic 9-point Mehrstellen Laplacian (0.1667 axial, 0.0833 diagonal -> nearly circular waves).
        const lapU =
          (uA[row + xm] + uA[row + xp] + uA[rowM + x] + uA[rowP + x]) * 0.166667 +
          (uA[rowM + xm] + uA[rowM + xp] + uA[rowP + xm] + uA[rowP + xp]) * 0.083333 -
          u;
        const lapV =
          (vA[row + xm] + vA[row + xp] + vA[rowM + x] + vA[rowP + x]) * 0.166667 +
          (vA[rowM + xm] + vA[rowM + xp] + vA[rowP + xm] + vA[rowP + xp]) * 0.083333 -
          v;

        const uvv = u * v * v;
        const f = feedMap[idx];
        const k = killMap[idx];
        let nu = u + (DIFF_U * lapU - uvv + f * (1 - u));
        let nv = v + (DIFF_V * lapV + uvv - (f + k) * v);
        if (nu < 0) nu = 0;
        else if (nu > 1) nu = 1;
        if (nv < 0) nv = 0;
        else if (nv > 1) nv = 1;
        uB[idx] = nu;
        vB[idx] = nv;
      }
    }
    const tu = uA;
    uA = uB;
    uB = tu;
    const tv = vA;
    vA = vB;
    vB = tv;
    totalSteps++;
  }
}

function render() {
  for (let i = 0; i < total; i++) {
    const idx = Math.min(255, Math.max(0, Math.floor((vA[i] / 0.36) * 255)));
    const p = i * 4;
    pixels[p] = lutR[idx];
    pixels[p + 1] = lutG[idx];
    pixels[p + 2] = lutB[idx];
    pixels[p + 3] = 255;
  }
  sctx.putImageData(imgData, 0, 0);

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(simCanvas, 0, 0, width, height);

  const vig = ctx.createRadialGradient(width * 0.56, height * 0.5, width * 0.24, width * 0.52, height * 0.5, width * 0.72);
  vig.addColorStop(0, 'rgba(28, 21, 14, 0)');
  vig.addColorStop(1, 'rgba(28, 21, 14, 0.24)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, width, height);

  stepsEl.textContent = String(totalSteps).padStart(4, '0');
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

canvas.addEventListener('pointerdown', (e) => {
  const rect = canvas.getBoundingClientRect();
  const gx = Math.floor(((e.clientX - rect.left) / rect.width) * GRID_W);
  const gy = Math.floor(((e.clientY - rect.top) / rect.height) * GRID_H);
  dropAsymmetricSeed(gx, gy, 4);
});

new ResizeObserver(layout).observe(hero);
layout();
resetField();
render();

function frame(now) {
  if (!lastMs) lastMs = now;
  const elapsed = Math.min(0.25, Math.max(0, (now - lastMs) / 1000));
  lastMs = now;
  stepCarry += elapsed * STEPS_PER_SEC;
  const todo = Math.min(72, Math.floor(stepCarry));
  if (todo > 0) {
    stepCarry -= todo;
    simulate(todo);
    if (totalSteps > 6200) resetField();
  }
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
