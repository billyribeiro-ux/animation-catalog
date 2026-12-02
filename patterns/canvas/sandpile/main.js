/**
 * Abelian sandpile (Bak-Tang-Wiesenfeld model). Every site with four or more grains simultaneously
 * sheds four grains—one to each cardinal neighbor—giving rise to self-similar fractal tilings and
 * glowing avalanche fronts. Click inside the lattice to drop an extra central-style grain column.
 */

// --- Tunables ---------------------------------------------------------------------------------
const GRID_SIZE = 131; // odd lattice width and height
const INITIAL_GRAINS = 42000; // central grain column seeded at startup
const PULSE_GRAINS = 14000; // fresh grain pulse dropped when avalanches quiet down
const STEPS_PER_SECOND = 420; // parallel toppling waves simulated per wall-clock second
const WARMUP_STEPS = 240; // waves run before first paint so fractal bands are visible at load
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const stepsEl = document.querySelector('[data-steps]');
const activeEl = document.querySelector('[data-active]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const N = GRID_SIZE * GRID_SIZE;
const MID = (GRID_SIZE - 1) >> 1;
const grid = new Int32Array(N);
const next = new Int32Array(N);

const off = document.createElement('canvas');
off.width = GRID_SIZE;
off.height = GRID_SIZE;
const offCtx = off.getContext('2d');
const img = offCtx.createImageData(GRID_SIZE, GRID_SIZE);
const pixels = new Uint32Array(img.data.buffer);

const pack = (r, g, b) => (255 << 24) | (b << 16) | (g << 8) | r;
const COLORS = [
  pack(18, 20, 28), // 0 grains: deep slate obsidian
  pack(38, 89, 143), // 1 grain: mineral cobalt
  pack(217, 154, 56), // 2 grains: warm ochre gold
  pack(242, 232, 207), // 3 grains: warm parchment ivory
  pack(255, 84, 43), // 4..7 grains: active avalanche vermilion
  pack(255, 168, 92), // 8+ grains: hot core flare
];

// Active bounding box keeps toppling loops fast during early expansion
let minX = MID;
let maxX = MID;
let minY = MID;
let maxY = MID;
let totalSteps = 0;
let lastActive = 0;

function seedPile(cx, cy, grains) {
  const x = Math.max(1, Math.min(GRID_SIZE - 2, cx));
  const y = Math.max(1, Math.min(GRID_SIZE - 2, cy));
  grid[y * GRID_SIZE + x] += grains;
  minX = Math.min(minX, Math.max(0, x - 1));
  maxX = Math.max(maxX, Math.min(GRID_SIZE - 1, x + 1));
  minY = Math.min(minY, Math.max(0, y - 1));
  maxY = Math.max(maxY, Math.min(GRID_SIZE - 1, y + 1));
}

function toppleWave() {
  const x0 = Math.max(0, minX);
  const x1 = Math.min(GRID_SIZE - 1, maxX);
  const y0 = Math.max(0, minY);
  const y1 = Math.min(GRID_SIZE - 1, maxY);

  // Copy active window plus a 1-cell border into next buffer
  const cx0 = Math.max(0, x0 - 1);
  const cx1 = Math.min(GRID_SIZE - 1, x1 + 1);
  const cy0 = Math.max(0, y0 - 1);
  const cy1 = Math.min(GRID_SIZE - 1, y1 + 1);
  for (let y = cy0; y <= cy1; y++) {
    const row = y * GRID_SIZE;
    for (let x = cx0; x <= cx1; x++) {
      next[row + x] = grid[row + x];
    }
  }

  let active = 0;
  let nMinX = GRID_SIZE;
  let nMaxX = -1;
  let nMinY = GRID_SIZE;
  let nMaxY = -1;

  for (let y = y0; y <= y1; y++) {
    const row = y * GRID_SIZE;
    for (let x = x0; x <= x1; x++) {
      const idx = row + x;
      const val = grid[idx];
      if (val >= 4) {
        const spill = val >> 2;
        next[idx] -= spill << 2;
        if (x > 0) next[idx - 1] += spill;
        if (x < GRID_SIZE - 1) next[idx + 1] += spill;
        if (y > 0) next[idx - GRID_SIZE] += spill;
        if (y < GRID_SIZE - 1) next[idx + GRID_SIZE] += spill;
        active++;
        if (x < nMinX) nMinX = x;
        if (x > nMaxX) nMaxX = x;
        if (y < nMinY) nMinY = y;
        if (y > nMaxY) nMaxY = y;
      }
    }
  }

  for (let y = cy0; y <= cy1; y++) {
    const row = y * GRID_SIZE;
    for (let x = cx0; x <= cx1; x++) {
      grid[row + x] = next[row + x];
    }
  }

  totalSteps++;
  lastActive = active;
  if (active > 0) {
    minX = Math.max(0, nMinX - 1);
    maxX = Math.min(GRID_SIZE - 1, nMaxX + 1);
    minY = Math.max(0, nMinY - 1);
    maxY = Math.min(GRID_SIZE - 1, nMaxY + 1);
  } else {
    // Re-energize the lattice once an avalanche finishes
    seedPile(MID, MID, PULSE_GRAINS);
  }
}

let width = 1;
let height = 1;
let boardX = 0;
let boardY = 0;
let boardSize = 1;

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  const side = width >= 900;
  const availW = side ? width * 0.52 : width * 0.88;
  const availH = side ? height * 0.84 : height * 0.56;
  boardSize = Math.max(131, Math.floor(Math.min(availW, availH) / GRID_SIZE) * GRID_SIZE || Math.floor(Math.min(availW, availH)));
  // Make sure board fills generously even if GRID_SIZE*k is smaller than avail
  boardSize = Math.round(Math.min(availW, availH));
  boardX = side ? Math.round(width * 0.44 + (width * 0.52 - boardSize) * 0.42) : Math.round((width - boardSize) * 0.5);
  boardY = side ? Math.round((height - boardSize) * 0.5) : Math.round(height - boardSize - 28);
}

function draw() {
  ctx.fillStyle = '#0b0c10';
  ctx.fillRect(0, 0, width, height);

  // Subtle architectural framing around the lattice plate
  const pad = 14;
  ctx.strokeStyle = 'rgba(242, 239, 233, 0.14)';
  ctx.lineWidth = 1;
  ctx.strokeRect(boardX - pad + 0.5, boardY - pad + 0.5, boardSize + pad * 2 - 1, boardSize + pad * 2 - 1);

  // Corner registration ticks
  const tick = 8;
  ctx.strokeStyle = 'rgba(255, 98, 56, 0.72)';
  ctx.beginPath();
  ctx.moveTo(boardX - pad, boardY - pad + tick);
  ctx.lineTo(boardX - pad, boardY - pad);
  ctx.lineTo(boardX - pad + tick, boardY - pad);
  ctx.moveTo(boardX + boardSize + pad - tick, boardY + boardSize + pad);
  ctx.lineTo(boardX + boardSize + pad, boardY + boardSize + pad);
  ctx.lineTo(boardX + boardSize + pad, boardY + boardSize + pad - tick);
  ctx.stroke();

  // Map lattice grain heights into RGBA pixels
  for (let i = 0; i < N; i++) {
    const v = grid[i];
    pixels[i] = v < 4 ? COLORS[v] : v < 8 ? COLORS[4] : COLORS[5];
  }
  offCtx.putImageData(img, 0, 0);

  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(off, boardX, boardY, boardSize, boardSize);

  // Delicate axis caption beneath lattice
  ctx.fillStyle = '#6c7382';
  ctx.font = '500 10px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'left';
  ctx.fillText('−65, −65', boardX - pad, boardY + boardSize + pad + 18);
  ctx.textAlign = 'center';
  ctx.fillText('ORIGIN 0,0 · CLICK TO DROP', boardX + boardSize * 0.5, boardY + boardSize + pad + 18);
  ctx.textAlign = 'right';
  ctx.fillText('+65, +65', boardX + boardSize + pad, boardY + boardSize + pad + 18);

  stepsEl.textContent = String(totalSteps).padStart(4, '0');
  activeEl.textContent = String(lastActive).padStart(4, '0');
}

canvas.addEventListener('click', (event) => {
  const rect = canvas.getBoundingClientRect();
  const gx = Math.floor(((event.clientX - rect.left - boardX) / boardSize) * GRID_SIZE);
  const gy = Math.floor(((event.clientY - rect.top - boardY) / boardSize) * GRID_SIZE);
  if (gx >= 0 && gx < GRID_SIZE && gy >= 0 && gy < GRID_SIZE) {
    seedPile(gx, gy, PULSE_GRAINS);
  }
});

seedPile(MID, MID, INITIAL_GRAINS);
for (let i = 0; i < WARMUP_STEPS; i++) toppleWave();

new ResizeObserver(layout).observe(hero);
layout();
draw();

let lastNow = performance.now();
let stepCredit = 0;

function frame(now) {
  const dt = Math.min(0.3, Math.max(0, (now - lastNow) / 1000));
  lastNow = now;
  stepCredit += dt * STEPS_PER_SECOND;
  const run = Math.min(180, Math.floor(stepCredit));
  stepCredit -= run;
  for (let i = 0; i < run; i++) toppleWave();
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
