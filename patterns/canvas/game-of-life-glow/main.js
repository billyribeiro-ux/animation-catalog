/**
 * Game of Life Glow.
 * Conway's Game of Life on a toroidal grid with warm phosphor birth/decay persistence
 * and periodic glider injections so the field stays lively indefinitely.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CELL_SIZE = 12; // pixel size of each grid cell
const STEP_RATE = 11; // generations per second
const DECAY = 0.84; // phosphor afterglow retention per generation
const GLIDER_EVERY = 24; // generations between fresh glider injections
const INITIAL_DENSITY = 0.22; // starting live cell probability
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1280;
let height = 720;
let cols = 100;
let rows = 60;
let grid = new Uint8Array(0);
let nextGrid = new Uint8Array(0);
let glow = new Float32Array(0);
let gen = 0;

let seed = 1337;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const GLIDER = [
  [1, 0],
  [2, 1],
  [0, 2],
  [1, 2],
  [2, 2],
];

function stampGlider(gx, gy) {
  for (let i = 0; i < GLIDER.length; i++) {
    const x = (gx + GLIDER[i][0] + cols) % cols;
    const y = (gy + GLIDER[i][1] + rows) % rows;
    const idx = y * cols + x;
    grid[idx] = 1;
    glow[idx] = 1;
  }
}

function initGrid() {
  cols = Math.max(24, Math.ceil(width / CELL_SIZE));
  rows = Math.max(16, Math.ceil(height / CELL_SIZE));
  grid = new Uint8Array(cols * rows);
  nextGrid = new Uint8Array(cols * rows);
  glow = new Float32Array(cols * rows);

  for (let i = 0; i < grid.length; i++) {
    const alive = rand() < INITIAL_DENSITY ? 1 : 0;
    grid[i] = alive;
    glow[i] = alive ? 1 : 0;
  }
  stampGlider(Math.floor(cols * 0.45), Math.floor(rows * 0.2));
  stampGlider(Math.floor(cols * 0.7), Math.floor(rows * 0.5));
}

function step() {
  gen++;
  for (let y = 0; y < rows; y++) {
    const ym = ((y - 1 + rows) % rows) * cols;
    const y0 = y * cols;
    const yp = ((y + 1) % rows) * cols;
    for (let x = 0; x < cols; x++) {
      const xm = (x - 1 + cols) % cols;
      const xp = (x + 1) % cols;
      const n =
        grid[ym + xm] +
        grid[ym + x] +
        grid[ym + xp] +
        grid[y0 + xm] +
        grid[y0 + xp] +
        grid[yp + xm] +
        grid[yp + x] +
        grid[yp + xp];
      const idx = y0 + x;
      const alive = grid[idx] ? (n === 2 || n === 3 ? 1 : 0) : n === 3 ? 1 : 0;
      nextGrid[idx] = alive;
      glow[idx] = alive ? 1 : glow[idx] * DECAY;
    }
  }
  const tmp = grid;
  grid = nextGrid;
  nextGrid = tmp;

  if (gen % GLIDER_EVERY === 0) {
    stampGlider(Math.floor(cols * (0.3 + rand() * 0.55)), Math.floor(rows * (0.1 + rand() * 0.7)));
  }
}

function draw() {
  ctx.fillStyle = '#070a08';
  ctx.fillRect(0, 0, width, height);

  const pad = 2;
  const s = CELL_SIZE - pad;

  for (let y = 0; y < rows; y++) {
    const py = y * CELL_SIZE + 1;
    const rowOff = y * cols;
    for (let x = 0; x < cols; x++) {
      const idx = rowOff + x;
      const g = glow[idx];
      if (g < 0.04) continue;
      const px = x * CELL_SIZE + 1;
      if (grid[idx]) {
        ctx.fillStyle = '#ffd670';
      } else {
        const r = Math.round(215 * g + 20);
        const gr = Math.round(135 * g * g + 14);
        const b = Math.round(38 * g * g + 8);
        ctx.fillStyle = `rgba(${r}, ${gr}, ${b}, ${Math.min(1, g * 0.9)})`;
      }
      ctx.fillRect(px, py, s, s);
    }
  }
}

function resize() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  initGrid();
  for (let i = 0; i < 6; i++) step();
  draw();
}

resize();
new ResizeObserver(resize).observe(hero);

let last = performance.now();
let acc = 0;
function frame(now) {
  const dt = Math.min(0.25, Math.max(0.008, (now - last) / 1000));
  last = now;
  acc += dt * STEP_RATE;
  const steps = Math.min(4, Math.floor(acc));
  if (steps > 0) {
    acc -= steps;
    for (let i = 0; i < steps; i++) step();
    draw();
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
