/**
 * Hexagonal Life (B2/S34, six neighbours, odd-r offset lattice, toroidal wrap).
 * The rule settles a random soup into travelling gliders and oscillators; cells
 * are drawn with an age colour (white spark to deep teal) and a short afterglow
 * trail where a cell just died. A safety re-seed keeps the lattice alive forever.
 */

// --- Tunables ---------------------------------------------------------------------------------
const GEN_MS = 130; // milliseconds per generation
const BIRTH = [2]; // neighbour counts that turn a dead cell on
const SURVIVE = [3, 4]; // neighbour counts that keep a live cell on
const SEED_DENSITY = 0.26; // fraction of live cells in the initial soup
const WARM_GENS = 90; // generations pre-run before the first paint
const TRAIL_GENS = 5; // generations a dead cell's afterglow lasts
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const genEl = document.querySelector('[data-gen]');
const popEl = document.querySelector('[data-pop]');
const stateEl = document.querySelector('[data-state]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const TAU = Math.PI * 2;

const R = 13; // hex circumradius, px
const HW = Math.sqrt(3) * R; // hex width
const ROW_H = 1.5 * R;
const EVEN = [[0, -1], [0, 1], [-1, -1], [-1, 0], [1, -1], [1, 0]];
const ODD = [[0, -1], [0, 1], [-1, 0], [-1, 1], [1, 0], [1, 1]];

let width = 1;
let height = 1;
let cols = 0;
let rows = 0;
let grid = null;
let age = null;
let deathAge = null;
let hexLayer = null;
let gen = 0;
let population = 0;
let nextGenAt = 0;
let starved = 0;
let seedMix = 1;

let seed = 424242;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const idx = (r, c) => r * cols + ((c % cols) + cols) % cols;

function soup() {
  for (let i = 0; i < cols * rows; i++) {
    grid[i] = random() < SEED_DENSITY ? 1 : 0;
    age[i] = grid[i];
    deathAge[i] = -99;
  }
}

function step() {
  const next = new Uint8Array(cols * rows);
  population = 0;
  for (let r = 0; r < rows; r++) {
    const offs = r % 2 ? ODD : EVEN;
    for (let c = 0; c < cols; c++) {
      let n = 0;
      for (let k = 0; k < 6; k++) if (grid[idx(r + offs[k][0], c + offs[k][1])]) n++;
      const i = idx(r, c);
      const alive = grid[i];
      next[i] = alive ? (SURVIVE.includes(n) ? 1 : 0) : BIRTH.includes(n) ? 1 : 0;
      if (alive && !next[i]) deathAge[i] = gen;
      if (next[i]) {
        age[i] = alive ? Math.min(9, age[i] + 1) : 1;
        population++;
      }
    }
  }
  grid = next;
  gen++;
  if (population < 12) {
    starved++;
    if (starved > 20) {
      seedMix++;
      for (let k = 0; k < 60; k++) {
        const r = Math.floor(rows * 0.5 + (random() - 0.5) * rows * 0.5);
        const c = Math.floor(cols * 0.5 + (random() - 0.5) * cols * 0.5);
        grid[idx(r, c)] = 1;
        age[idx(r, c)] = 1;
      }
      starved = 0;
      stateEl.textContent = 're-seeded';
    }
  } else {
    starved = 0;
    if (gen % 30 === 0) stateEl.textContent = population > 220 ? 'blooming' : 'gliders';
  }
}

function hexPath(c, x, y) {
  c.beginPath();
  c.moveTo(x, y - R);
  c.lineTo(x + HW / 2, y - R / 2);
  c.lineTo(x + HW / 2, y + R / 2);
  c.lineTo(x, y + R);
  c.lineTo(x - HW / 2, y + R / 2);
  c.lineTo(x - HW / 2, y - R / 2);
  c.closePath();
}

function buildHexLayer() {
  hexLayer = document.createElement('canvas');
  hexLayer.width = Math.round(width * DPR);
  hexLayer.height = Math.round(height * DPR);
  const c = hexLayer.getContext('2d');
  c.setTransform(DPR, 0, 0, DPR, 0, 0);
  c.strokeStyle = 'rgba(120, 150, 220, 0.07)';
  c.lineWidth = 1;
  for (let r = 0; r < rows; r++) {
    const y = r * ROW_H + R;
    for (let col = 0; col < cols; col++) {
      const x = col * HW + (r % 2 ? HW / 2 : 0) + HW / 2;
      hexPath(c, x, y);
      c.stroke();
    }
  }
}

const AGE_COLORS = ['#f4f7ff', '#9fe2ff', '#59b7e8', '#3f8fc0', '#2b6f9e'];
const TRAIL_COLORS = ['rgba(96, 140, 210, 0.30)', 'rgba(96, 140, 210, 0.18)', 'rgba(96, 140, 210, 0.09)'];

function render(now) {
  const t = now / 1000;
  if (nextGenAt === 0) nextGenAt = t * 1000 + 400;
  let guard = 0;
  while (t * 1000 >= nextGenAt && guard < 3) {
    step();
    nextGenAt += GEN_MS;
    guard++;
  }
  if (t * 1000 >= nextGenAt) nextGenAt = t * 1000 + GEN_MS; // fell behind; resync

  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.clearRect(0, 0, width, height);
  ctx.drawImage(hexLayer, 0, 0, width, height);
  for (let r = 0; r < rows; r++) {
    const y = r * ROW_H + R;
    for (let col = 0; col < cols; col++) {
      const i = r * cols + col;
      const x = col * HW + (r % 2 ? HW / 2 : 0) + HW / 2;
      if (grid[i]) {
        ctx.fillStyle = AGE_COLORS[Math.min(AGE_COLORS.length - 1, age[i] - 1)];
        hexPath(ctx, x, y);
        ctx.fill();
      } else {
        const since = gen - deathAge[i];
        if (since >= 0 && since < TRAIL_GENS) {
          ctx.fillStyle = TRAIL_COLORS[Math.min(TRAIL_COLORS.length - 1, Math.floor(since / 2))];
          hexPath(ctx, x, y);
          ctx.fill();
        }
      }
    }
  }
  genEl.textContent = String(gen % 10000).padStart(4, '0');
  popEl.textContent = String(population).padStart(3, '0');
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  cols = Math.ceil(width / HW) + 1;
  rows = Math.ceil(height / ROW_H) + 1;
  grid = new Uint8Array(cols * rows);
  age = new Uint8Array(cols * rows);
  deathAge = new Int16Array(cols * rows);
  gen = 0;
  nextGenAt = 0;
  soup();
  for (let k = 0; k < WARM_GENS; k++) step();
  buildHexLayer();
}

new ResizeObserver(layout).observe(hero);
layout();

function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
