/**
 * Crystal Growth — Dendrite Solidification: Clifford Reiter 6-fold hexagonal cellular growth
 * model simulating dendritic crystals branching outward through a supercooled fluid, rendered
 * via an isotropic precomputed hex-to-pixel lookup table with glowing depletion boundaries.
 */

// --- Tunables ---------------------------------------------------------------------------------
const ALPHA = 1.0; // supercooled vapor/fluid diffusion rate across 6 hex neighbors
const BETA = 0.545; // initial background supercooling mass (0.45..0.65 tunes branching)
const GAMMA = 0.0024; // constant supercooling accretion at receptive solid boundary cells
const STEPS_PER_SEC = 76; // solidification iterations stepped per wall-clock second
const WARMUP_STEPS = 72; // initial steps so emerging 6-fold star dendrites appear on frame 0
const MAX_STEPS = 310; // cycle length before melting back into supercooled fluid
// ---------------------------------------------------------------------------------------------

const BUF_W = 320;
const BUF_H = 180;
const HEX_DX = 2.0;
const HEX_DY = HEX_DX * 0.8660254;
const HEX_W = Math.ceil(BUF_W / HEX_DX) + 2;
const HEX_H = Math.ceil(BUF_H / HEX_DY) + 2;
const HEX_TOTAL = HEX_W * HEX_H;

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const solidEl = document.querySelector('[data-solid]');
const stepEl = document.querySelector('[data-step]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const simCanvas = document.createElement('canvas');
simCanvas.width = BUF_W;
simCanvas.height = BUF_H;
const sctx = simCanvas.getContext('2d');
const imgData = sctx.createImageData(BUF_W, BUF_H);
const px = imgData.data;

// Precompute exact nearest-hex cell index for every pixel in the 320x180 16:9 image buffer.
const pixelToHex = new Int32Array(BUF_W * BUF_H);
for (let py = 0; py < BUF_H; py++) {
  const row = Math.max(0, Math.min(HEX_H - 1, Math.round(py / HEX_DY)));
  const xOff = (row & 1) ? HEX_DX * 0.5 : 0;
  for (let px0 = 0; px0 < BUF_W; px0++) {
    const col = Math.max(0, Math.min(HEX_W - 1, Math.round((px0 - xOff) / HEX_DX)));
    pixelToHex[py * BUF_W + px0] = row * HEX_W + col;
  }
}

const mass = new Float32Array(HEX_TOTAL);
const diffU = new Float32Array(HEX_TOTAL);
const nextU = new Float32Array(HEX_TOTAL);
const frozenV = new Float32Array(HEX_TOTAL);
const receptive = new Uint8Array(HEX_TOTAL);

// Precompute 6-neighbor index offsets for even and odd rows of the hex lattice.
function seedCrystal(nx, ny) {
  const row = Math.max(3, Math.min(HEX_H - 4, Math.round((ny * BUF_H) / HEX_DY)));
  const col = Math.max(3, Math.min(HEX_W - 4, Math.round((nx * BUF_W) / HEX_DX)));
  mass[row * HEX_W + col] = 1.0;
}

let simSteps = 0;
let stepCarry = 0;
let lastMs = 0;
let frozenCount = 0;
let width = 1280;
let height = 720;

function resetFluid() {
  mass.fill(BETA);
  simSteps = 0;
  // Primary heroic dendrite right of center + two companion nucleation seeds for crystal impingement.
  seedCrystal(0.62, 0.5);
  seedCrystal(0.87, 0.24);
  seedCrystal(0.45, 0.82);
  for (let i = 0; i < WARMUP_STEPS; i++) stepSolidification();
}

function stepSolidification() {
  const w = HEX_W;
  const h = HEX_H;
  receptive.fill(0);
  frozenCount = 0;

  // Mark receptive cells: frozen cells (mass >= 1) plus their 6 hexagonal neighbors.
  for (let y = 1; y < h - 1; y++) {
    const odd = y & 1;
    const row = y * w;
    const dxL = odd ? 0 : -1;
    const dxR = odd ? 1 : 0;
    for (let x = 1; x < w - 1; x++) {
      const i = row + x;
      if (mass[i] >= 1.0) {
        frozenCount++;
        receptive[i] = 1;
        receptive[i - 1] = 1;
        receptive[i + 1] = 1;
        receptive[i - w + dxL] = 1;
        receptive[i - w + dxR] = 1;
        receptive[i + w + dxL] = 1;
        receptive[i + w + dxR] = 1;
      }
    }
  }

  for (let i = 0; i < HEX_TOTAL; i++) {
    if (receptive[i]) {
      diffU[i] = 0;
      frozenV[i] = mass[i] + GAMMA;
    } else {
      diffU[i] = mass[i];
      frozenV[i] = 0;
    }
  }

  // Hexagonal 6-neighbor diffusion of supercooled fluid u
  const selfW = 1 - ALPHA * 0.5;
  const neiW = ALPHA / 12;
  for (let y = 1; y < h - 1; y++) {
    const odd = y & 1;
    const row = y * w;
    const dxL = odd ? 0 : -1;
    const dxR = odd ? 1 : 0;
    for (let x = 1; x < w - 1; x++) {
      const i = row + x;
      const sum6 =
        diffU[i - 1] +
        diffU[i + 1] +
        diffU[i - w + dxL] +
        diffU[i - w + dxR] +
        diffU[i + w + dxL] +
        diffU[i + w + dxR];
      nextU[i] = diffU[i] * selfW + sum6 * neiW;
    }
  }

  // Keep domain rim replenished at background supercooling BETA
  for (let x = 0; x < w; x++) {
    mass[x] = BETA;
    mass[(h - 1) * w + x] = BETA;
  }
  for (let y = 0; y < h; y++) {
    mass[y * w] = BETA;
    mass[y * w + (w - 1)] = BETA;
  }

  for (let y = 1; y < h - 1; y++) {
    const row = y * w;
    for (let x = 1; x < w - 1; x++) {
      const i = row + x;
      mass[i] = frozenV[i] + nextU[i];
    }
  }

  simSteps++;
}

function render() {
  const nPix = BUF_W * BUF_H;
  for (let i = 0; i < nPix; i++) {
    const cell = pixelToHex[i];
    const m = mass[cell];
    const p = i * 4;

    if (m >= 1.0) {
      // Solid crystalline dendrite: sparkling glacier-white tips & faceted sapphire-cyan ribs
      const excess = Math.min(1, (m - 1.0) * 1.45);
      const isEdge = receptive[cell] && m < 1.16 ? 1 : 0;
      const r = Math.min(255, Math.round(136 + excess * 116 + isEdge * 60));
      const g = Math.min(255, Math.round(218 + excess * 37 + isEdge * 28));
      const b = 255;
      px[p] = r;
      px[p + 1] = g;
      px[p + 2] = b;
    } else if (receptive[cell]) {
      // Active solidification interface: electric cyan phase-change halo
      const t = Math.max(0, Math.min(1, m));
      px[p] = Math.round(24 + t * 88);
      px[p + 1] = Math.round(96 + t * 130);
      px[p + 2] = Math.round(176 + t * 79);
    } else {
      // Supercooled liquid showing diffusion-depletion thermal halo around advancing arms
      const deplete = Math.max(0, Math.min(1, (BETA - m) / (BETA * 0.65)));
      px[p] = Math.round(6 + deplete * 24);
      px[p + 1] = Math.round(12 + deplete * 64);
      px[p + 2] = Math.round(24 + deplete * 108);
    }
    px[p + 3] = 255;
  }

  sctx.putImageData(imgData, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(simCanvas, 0, 0, width, height);

  // Subtle polarized cryo-vignette framing the viewport edges
  const vig = ctx.createRadialGradient(width * 0.62, height * 0.5, width * 0.18, width * 0.55, height * 0.5, width * 0.72);
  vig.addColorStop(0, 'rgba(6, 12, 24, 0)');
  vig.addColorStop(1, 'rgba(4, 8, 16, 0.48)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, width, height);

  const pct = ((frozenCount / HEX_TOTAL) * 100).toFixed(1);
  solidEl.textContent = `${pct}%`;
  stepEl.textContent = String(simSteps).padStart(3, '0');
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
  seedCrystal((e.clientX - rect.left) / rect.width, (e.clientY - rect.top) / rect.height);
});

new ResizeObserver(layout).observe(hero);
layout();
resetFluid();
render();

function frame(now) {
  if (!lastMs) lastMs = now;
  const elapsed = Math.min(0.25, Math.max(0, (now - lastMs) / 1000));
  lastMs = now;
  stepCarry += elapsed * STEPS_PER_SEC;
  const todo = Math.min(12, Math.floor(stepCarry));
  if (todo > 0) {
    stepCarry -= todo;
    for (let i = 0; i < todo; i++) stepSolidification();
    if (simSteps > MAX_STEPS) resetFluid();
  }
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
