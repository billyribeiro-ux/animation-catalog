/**
 * 2D Gray-Scott reaction-diffusion zebra-stripe simulation.
 *
 * Chemicals U and V diffuse across a compact offscreen pixel buffer (GRID_W x GRID_H) using a
 * 9-point Laplacian stencil. Feed and kill rates in the labyrinth regime carve crisp organic
 * stripes that continuously propagate and bifurcate across the dark canvas.
 */

// --- Tunables ---------------------------------------------------------------------------------
const GRID_W = 192; // offscreen simulation buffer width (kept compact for software rendering)
const GRID_H = 108; // offscreen simulation buffer height (16:9 aspect)
const DIFF_U = 1.0; // diffusion rate of substrate U
const DIFF_V = 0.5; // diffusion rate of activator V
const FEED = 0.037; // replenishment rate of U (labyrinth / zebra-stripe regime)
const KILL = 0.060; // decay rate of V
const WARMUP_STEPS = 920; // iterations solved synchronously before the first frame
const STEPS_PER_SEC = 340; // target simulation iterations per wall-clock second
const PULSE_INTERVAL = 1.6; // seconds between subtle peripheral seed injections
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const stepsEl = document.querySelector('[data-steps]');
const densityEl = document.querySelector('[data-density]');
const paramsEl = document.querySelector('[data-params]');
paramsEl.textContent = `${FEED.toFixed(3)} / ${KILL.toFixed(3)}`;

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let width = 1;
let height = 1;

const offscreen = document.createElement('canvas');
offscreen.width = GRID_W;
offscreen.height = GRID_H;
const offCtx = offscreen.getContext('2d');
const imgData = offCtx.createImageData(GRID_W, GRID_H);
const pixels = imgData.data;

const size = GRID_W * GRID_H;
let uA = new Float32Array(size);
let vA = new Float32Array(size);
let uB = new Float32Array(size);
let vB = new Float32Array(size);

// Precompute 256-step RGBA palette LUT: obsidian -> deep teal -> warm ivory & amber ridge.
const lut = new Uint8ClampedArray(256 * 4);
const stops = [
  [0.0, 7, 9, 12],
  [0.18, 12, 22, 30],
  [0.36, 20, 56, 68],
  [0.58, 72, 134, 132],
  [0.78, 214, 180, 114],
  [1.0, 246, 240, 224],
];
for (let i = 0; i < 256; i++) {
  const t = i / 255;
  let s0 = stops[0];
  let s1 = stops[stops.length - 1];
  for (let s = 0; s < stops.length - 1; s++) {
    if (t >= stops[s][0] && t <= stops[s + 1][0]) {
      s0 = stops[s];
      s1 = stops[s + 1];
      break;
    }
  }
  const f = s1[0] === s0[0] ? 0 : (t - s0[0]) / (s1[0] - s0[0]);
  lut[i * 4] = Math.round(s0[1] + (s1[1] - s0[1]) * f);
  lut[i * 4 + 1] = Math.round(s0[2] + (s1[2] - s0[2]) * f);
  lut[i * 4 + 2] = Math.round(s0[3] + (s1[3] - s0[3]) * f);
  lut[i * 4 + 3] = 255;
}

// Deterministic PRNG for reproducible organic stripe seeds.
let seed = 4219;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

function dropSeed(cx, cy, rx, ry) {
  for (let y = Math.max(2, cy - ry); y <= Math.min(GRID_H - 3, cy + ry); y++) {
    for (let x = Math.max(2, cx - rx); x <= Math.min(GRID_W - 3, cx + rx); x++) {
      const dx = (x - cx) / rx;
      const dy = (y - cy) / ry;
      if (dx * dx + dy * dy <= 1) {
        const idx = y * GRID_W + x;
        uA[idx] = 0.5 + (rand() - 0.5) * 0.08;
        vA[idx] = 0.25 + (rand() - 0.5) * 0.08;
      }
    }
  }
}

function initSimulation() {
  uA.fill(1);
  vA.fill(0);
  // Seed elongated stripe nuclei across the stage so dense interlocking zebra corridors fill
  // the dark buffer right from frame 0 and keep bifurcating across captures.
  const nuclei = [
    [0.42, 0.20, 12, 2],
    [0.58, 0.16, 3, 11],
    [0.76, 0.22, 13, 2],
    [0.90, 0.30, 3, 12],
    [0.48, 0.44, 14, 2],
    [0.65, 0.48, 3, 13],
    [0.82, 0.50, 12, 2],
    [0.36, 0.66, 10, 2],
    [0.54, 0.72, 3, 12],
    [0.72, 0.76, 13, 2],
    [0.88, 0.78, 4, 10],
    [0.24, 0.36, 8, 2],
    [0.26, 0.82, 9, 2],
  ];
  for (const [fx, fy, rx, ry] of nuclei) {
    dropSeed(Math.round(GRID_W * fx), Math.round(GRID_H * fy), rx, ry);
  }
}

function stepOnce(feedOffset) {
  const f = FEED + feedOffset;
  const fk = f + KILL;
  const w = GRID_W;
  const h = GRID_H;

  for (let y = 0; y < h; y++) {
    const ym = (y === 0 ? h - 1 : y - 1) * w;
    const yc = y * w;
    const yp = (y === h - 1 ? 0 : y + 1) * w;

    for (let x = 0; x < w; x++) {
      const xm = x === 0 ? w - 1 : x - 1;
      const xp = x === w - 1 ? 0 : x + 1;
      const i = yc + x;
      const u = uA[i];
      const v = vA[i];

      const lapU =
        (uA[yc + xm] + uA[yc + xp] + uA[ym + x] + uA[yp + x]) * 0.2 +
        (uA[ym + xm] + uA[ym + xp] + uA[yp + xm] + uA[yp + xp]) * 0.05 -
        u;
      const lapV =
        (vA[yc + xm] + vA[yc + xp] + vA[ym + x] + vA[yp + x]) * 0.2 +
        (vA[ym + xm] + vA[ym + xp] + vA[yp + xm] + vA[yp + xp]) * 0.05 -
        v;

      const uvv = u * v * v;
      let nu = u + (DIFF_U * lapU - uvv + f * (1 - u));
      let nv = v + (DIFF_V * lapV + uvv - fk * v);
      uB[i] = nu < 0 ? 0 : nu > 1 ? 1 : nu;
      vB[i] = nv < 0 ? 0 : nv > 1 ? 1 : nv;
    }
  }

  let tmp = uA;
  uA = uB;
  uB = tmp;
  tmp = vA;
  vA = vB;
  vB = tmp;
}

let totalSteps = 0;
function renderBuffer(phase) {
  let active = 0;
  for (let i = 0; i < size; i++) {
    const v = vA[i];
    if (v > 0.14) active++;
    // Soft high-contrast zebra contour mapping with subtle shimmer along active ridge fronts.
    const ridge = Math.min(1, Math.max(0, (v - 0.06) / 0.34));
    const shaped = ridge * ridge * (3 - 2 * ridge);
    const idx = Math.min(255, Math.max(0, Math.floor((shaped * 0.94 + Math.sin(phase + v * 12) * 0.03 + 0.03) * 255))) * 4;
    const p = i * 4;
    pixels[p] = lut[idx];
    pixels[p + 1] = lut[idx + 1];
    pixels[p + 2] = lut[idx + 2];
    pixels[p + 3] = 255;
  }
  offCtx.putImageData(imgData, 0, 0);

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(offscreen, 0, 0, width, height);

  stepsEl.textContent = String(totalSteps).padStart(4, '0');
  densityEl.textContent = `${((active / size) * 100).toFixed(1)}%`;
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

initSimulation();
for (let i = 0; i < WARMUP_STEPS; i++) {
  stepOnce(0);
  totalSteps++;
}

new ResizeObserver(layout).observe(hero);
layout();
renderBuffer(0);

// Subtle pointer seeding for interactive visitors.
hero.addEventListener('pointermove', (event) => {
  const rect = hero.getBoundingClientRect();
  const gx = Math.floor(((event.clientX - rect.left) / rect.width) * GRID_W);
  const gy = Math.floor(((event.clientY - rect.top) / rect.height) * GRID_H);
  dropSeed(gx, gy, 3, 3);
});

let lastNow = performance.now();
let stepBudget = 0;
let pulseClock = 0;
let pulseIndex = 0;
const pulseSpots = [
  [0.62, 0.22],
  [0.86, 0.52],
  [0.52, 0.78],
  [0.74, 0.44],
  [0.38, 0.30],
];

function frame(now) {
  const dt = Math.min(0.25, Math.max(0.008, (now - lastNow) / 1000));
  lastNow = now;
  const elapsed = now / 1000;

  // Periodic peripheral reagent drops keep the stripe wavefronts actively reorganising.
  pulseClock += dt;
  if (pulseClock >= PULSE_INTERVAL) {
    pulseClock -= PULSE_INTERVAL;
    const spot = pulseSpots[pulseIndex % pulseSpots.length];
    pulseIndex++;
    dropSeed(Math.round(GRID_W * spot[0]), Math.round(GRID_H * spot[1]), 5, 3);
  }

  stepBudget += dt * STEPS_PER_SEC;
  const count = Math.min(90, Math.floor(stepBudget));
  stepBudget -= count;
  const feedWave = Math.sin(elapsed * 0.9) * 0.0022;
  for (let i = 0; i < count; i++) {
    stepOnce(feedWave);
    totalSteps++;
  }

  renderBuffer(elapsed * 1.4);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
