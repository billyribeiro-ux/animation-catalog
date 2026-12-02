/**
 * Gray-Scott reaction-diffusion simulation rendered onto a compact 2D canvas scaled smoothly by CSS.
 *
 * Integrates coupled concentrations U and V with a 9-point isotropic Laplacian stencil in
 * zero-allocation Float32Arrays. Maps V and its directional gradient through a precomputed
 * 256-entry coral-and-bone LUT so ridges catch subtle relief shading as they grow and bifurcate.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SIM_W = 240; // simulation grid width (scaled up smoothly by CSS)
const SIM_H = 135; // simulation grid height (16:9 matching hero viewport)
const DU = 1.0; // diffusion rate of activator substrate U
const DV = 0.5; // diffusion rate of reagent V
const FEED = 0.037; // supply rate f (coral / labyrinth regime)
const KILL = 0.060; // decay rate k
const DT = 1.0; // Euler integration step
const WARMUP_STEPS = 1350; // iterations pre-run before first paint so branching coral labyrinths are rich
const STEPS_PER_SEC = 580; // wall-clock simulation steps per second
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const feedEl = document.querySelector('[data-feed]');
const killEl = document.querySelector('[data-kill]');
const stepsEl = document.querySelector('[data-steps]');

canvas.width = SIM_W;
canvas.height = SIM_H;

const SIZE = SIM_W * SIM_H;
let u = new Float32Array(SIZE);
let v = new Float32Array(SIZE);
let uNext = new Float32Array(SIZE);
let vNext = new Float32Array(SIZE);

const imageData = ctx.createImageData(SIM_W, SIM_H);
const pixels = imageData.data;

// Precompute color ramp LUT (256 stops): deep obsidian -> plum -> warm coral -> bone ivory.
const lutR = new Uint8Array(256);
const lutG = new Uint8Array(256);
const lutB = new Uint8Array(256);
{
  const stops = [
    [0.0, 12, 13, 18],
    [0.24, 34, 24, 38],
    [0.48, 128, 48, 62],
    [0.72, 232, 124, 92],
    [0.92, 246, 224, 200],
    [1.0, 255, 248, 238],
  ];
  for (let i = 0; i < 256; i++) {
    const t = i / 255;
    let s0 = stops[0];
    let s1 = stops[stops.length - 1];
    for (let k = 0; k < stops.length - 1; k++) {
      if (t >= stops[k][0] && t <= stops[k + 1][0]) {
        s0 = stops[k];
        s1 = stops[k + 1];
        break;
      }
    }
    const span = Math.max(1e-5, s1[0] - s0[0]);
    const f = (t - s0[0]) / span;
    lutR[i] = Math.round(s0[1] + (s1[1] - s0[1]) * f);
    lutG[i] = Math.round(s0[2] + (s1[2] - s0[2]) * f);
    lutB[i] = Math.round(s0[3] + (s1[3] - s0[3]) * f);
  }
}

let simSteps = 0;

function seedDisc(cx, cy, radius) {
  const r2 = radius * radius;
  for (let dy = -radius; dy <= radius; dy++) {
    const y = (cy + dy + SIM_H) % SIM_H;
    for (let dx = -radius; dx <= radius; dx++) {
      if (dx * dx + dy * dy <= r2) {
        const x = (cx + dx + SIM_W) % SIM_W;
        const idx = y * SIM_W + x;
        u[idx] = 0.5;
        v[idx] = 0.25 + ((dx * 13 + dy * 7) & 3) * 0.015;
      }
    }
  }
}

function initField() {
  u.fill(1.0);
  v.fill(0.0);
  simSteps = 0;

  // Seed asymmetric organic nucleation sites across the right-center and margins so branching
  // fronts collide and curl visibly across the whole canvas.
  const seeds = [
    [Math.round(SIM_W * 0.62), Math.round(SIM_H * 0.50), 7],
    [Math.round(SIM_W * 0.74), Math.round(SIM_H * 0.34), 6],
    [Math.round(SIM_W * 0.54), Math.round(SIM_H * 0.68), 6],
    [Math.round(SIM_W * 0.84), Math.round(SIM_H * 0.64), 6],
    [Math.round(SIM_W * 0.44), Math.round(SIM_H * 0.30), 5],
    [Math.round(SIM_W * 0.70), Math.round(SIM_H * 0.78), 5],
    [Math.round(SIM_W * 0.26), Math.round(SIM_H * 0.22), 4],
    [Math.round(SIM_W * 0.30), Math.round(SIM_H * 0.80), 4],
  ];
  for (let i = 0; i < seeds.length; i++) {
    seedDisc(seeds[i][0], seeds[i][1], seeds[i][2]);
  }
  // Small bridge bar near center-right to break radial symmetry into labyrinth folds early.
  for (let x = Math.round(SIM_W * 0.58); x < Math.round(SIM_W * 0.69); x++) {
    const y = Math.round(SIM_H * 0.44);
    u[y * SIM_W + x] = 0.48;
    v[y * SIM_W + x] = 0.26;
  }

  for (let i = 0; i < WARMUP_STEPS; i++) iterate();
}

function iterate() {
  const f = FEED;
  const fk = FEED + KILL;
  const w = SIM_W;
  const h = SIM_H;

  for (let y = 0; y < h; y++) {
    const ym = (y === 0 ? h - 1 : y - 1) * w;
    const y0 = y * w;
    const yp = (y === h - 1 ? 0 : y + 1) * w;

    for (let x = 0; x < w; x++) {
      const xm = x === 0 ? w - 1 : x - 1;
      const xp = x === w - 1 ? 0 : x + 1;
      const i = y0 + x;

      const uc = u[i];
      const vc = v[i];

      const lapU =
        (u[ym + xm] + u[ym + xp] + u[yp + xm] + u[yp + xp]) * 0.05 +
        (u[ym + x] + u[yp + x] + u[y0 + xm] + u[y0 + xp]) * 0.2 -
        uc;
      const lapV =
        (v[ym + xm] + v[ym + xp] + v[yp + xm] + v[yp + xp]) * 0.05 +
        (v[ym + x] + v[yp + x] + v[y0 + xm] + v[y0 + xp]) * 0.2 -
        vc;

      const uvv = uc * vc * vc;
      let nu = uc + (DU * lapU - uvv + f * (1 - uc)) * DT;
      let nv = vc + (DV * lapV + uvv - fk * vc) * DT;

      if (nu < 0) nu = 0;
      else if (nu > 1) nu = 1;
      if (nv < 0) nv = 0;
      else if (nv > 1) nv = 1;

      uNext[i] = nu;
      vNext[i] = nv;
    }
  }

  let tmp = u; u = uNext; uNext = tmp;
  tmp = v; v = vNext; vNext = tmp;
  simSteps++;
}

function draw() {
  const w = SIM_W;
  const h = SIM_H;

  for (let y = 0; y < h; y++) {
    const row = y * w;
    const yp = (y === h - 1 ? 0 : y + 1) * w;
    for (let x = 0; x < w; x++) {
      const i = row + x;
      const xp = x === w - 1 ? 0 : x + 1;
      const val = v[i];
      // Directional finite-difference bevel gives the chemical ridges tactile relief.
      const slope = (v[row + xp] - val) + (v[yp + x] - val);
      const shade = Math.max(0, Math.min(1, val * 2.55 - slope * 0.85));
      const idx = (shade * 255) | 0;
      const p = i * 4;
      pixels[p] = lutR[idx];
      pixels[p + 1] = lutG[idx];
      pixels[p + 2] = lutB[idx];
      pixels[p + 3] = 255;
    }
  }

  ctx.putImageData(imageData, 0, 0);
  stepsEl.textContent = String(simSteps).padStart(4, '0');
}

// Allow interactive seeding when clicking or dragging on the surface.
let painting = false;
function dropAt(e) {
  const rect = canvas.getBoundingClientRect();
  const sx = Math.floor(((e.clientX - rect.left) / rect.width) * SIM_W);
  const sy = Math.floor(((e.clientY - rect.top) / rect.height) * SIM_H);
  seedDisc(sx, sy, 4);
}
canvas.addEventListener('pointerdown', (e) => {
  painting = true;
  dropAt(e);
});
window.addEventListener('pointermove', (e) => {
  if (painting) dropAt(e);
});
window.addEventListener('pointerup', () => {
  painting = false;
});

feedEl.textContent = FEED.toFixed(3);
killEl.textContent = KILL.toFixed(3);

initField();
draw();

let lastTime = performance.now();
let carry = 0;

function frame(now) {
  const dtSec = Math.min(0.25, Math.max(0, (now - lastTime) / 1000));
  lastTime = now;
  carry += dtSec * STEPS_PER_SEC;
  const steps = Math.min(24, Math.floor(carry));
  if (steps > 0) {
    carry -= steps;
    for (let i = 0; i < steps; i++) iterate();
  }
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
