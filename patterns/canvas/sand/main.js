/**
 * Falling-sand cellular automaton. Each cell of a coarse grid is empty, a wall or a grain
 * with a colour. On every step a grain falls if the cell below is free, otherwise it slides
 * to a free diagonal, otherwise it rests. A spout pours layered colours from the top, the
 * floor has two gaps the piles spill into, and the pointer pours wherever it rests.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CELL = 4; // px per grain in a 720px-tall hero
const MAX_GRAINS = 6000; // grains in the scene at once
const POUR = 400; // grains per second from the spout
const STRATUM = 0.85; // seconds per colour layer
const COLORS = ['#e9b949', '#d9662b', '#f3e6c8', '#a8472a', '#e7d37b']; // the layers, in order
const SPOUT_X = 0.66; // spout position as a share of the width
const DRAIN_OFFSET = 250; // px from the spout to the centre of each floor gap
const DRAIN_WIDTH = 38; // px width of each floor gap
const STEPS_PER_SECOND = 110; // automaton speed
const POINTER_POUR = 460; // grains per second from the pointer
const WARMUP = 12; // seconds simulated before the first frame
const WALL = 255;
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const grainsReadout = document.querySelector('[data-grains]');
const pouredReadout = document.querySelector('[data-poured]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

// Grains are drawn into a grid-sized offscreen canvas and scaled up without smoothing.
const off = document.createElement('canvas');
const offCtx = off.getContext('2d');

const toUint32 = (hex) => {
  const value = parseInt(hex.slice(1), 16);
  return (0xff000000 | ((value & 0xff) << 16) | (value & 0xff00) | ((value >> 16) & 0xff)) >>> 0;
};
const lookup = new Uint32Array(256);
COLORS.forEach((hex, index) => {
  lookup[index + 1] = toUint32(hex);
});
lookup[WALL] = toUint32('#4a4036');

let width = 0;
let height = 0;
let unit = 1;
let cellSize = CELL;
let cols = 0;
let rows = 0;
let total = 0;
let grid = new Uint8Array(0);
let pixels = new Uint32Array(0);
let image = null;
let spoutX = 0;
let spoutCol = 0;
let gapHalf = 3;
let leftGap = 0;
let rightGap = 0;
let spoutCarry = 0;
let pointerCarry = 0;
let count = 0;
let poured = 0;
let simTime = 0;
let shownGrains = -1;
let shownPoured = -1;
let seed = 0x9e3779b9;
const random = () => {
  seed ^= seed << 13;
  seed ^= seed >>> 17;
  seed ^= seed << 5;
  return (seed >>> 0) / 4294967296;
};
const pointer = { col: 0, row: 0, active: false };

// Sizes the grid and builds the floor, then runs the scene forward so the first frame already
// shows a dune. A resize rebuilds with a short warm-up so the page never stalls.
function build(warmup) {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.imageSmoothingEnabled = false;
  unit = Math.min(width, height) / 720;
  cellSize = CELL * unit;
  cols = Math.ceil(width / cellSize);
  rows = Math.ceil(height / cellSize);
  total = cols * rows;

  grid = new Uint8Array(total);
  spoutX = width * SPOUT_X;
  spoutCol = Math.round(spoutX / cellSize);
  gapHalf = Math.max(3, Math.round(((DRAIN_WIDTH * unit) / cellSize) * 0.5));
  leftGap = Math.round(spoutCol - (DRAIN_OFFSET * unit) / cellSize);
  rightGap = Math.round(spoutCol + (DRAIN_OFFSET * unit) / cellSize);
  const floorRow = (rows - 1) * cols;
  for (let col = 0; col < cols; col++) {
    const inGap = Math.abs(col - leftGap) < gapHalf || Math.abs(col - rightGap) < gapHalf;
    grid[floorRow + col] = inGap ? 0 : WALL;
  }

  off.width = cols;
  off.height = rows;
  image = offCtx.createImageData(cols, rows);
  pixels = new Uint32Array(image.data.buffer);
  count = 0;
  poured = 0;
  simTime = 0;
  spoutCarry = 0;
  for (let time = 0; time < warmup; time += 1 / STEPS_PER_SECOND) step();
}

function spawn(col, row, color) {
  if (col < 1 || col > cols - 2 || row < 1 || row > rows - 2) return;
  const index = row * cols + col;
  if (grid[index] !== 0) return;
  grid[index] = color;
  count++;
  poured++;
}

function step() {
  simTime += 1 / STEPS_PER_SECOND;
  const color = 1 + (Math.floor(simTime / STRATUM) % COLORS.length);
  const floorRow = (rows - 1) * cols;

  // Grains that reach a floor gap fall out of the scene.
  for (let pass = 0; pass < 2; pass++) {
    const center = pass ? rightGap : leftGap;
    for (let col = center - gapHalf; col < center + gapHalf; col++) {
      const index = floorRow + col;
      if (grid[index] !== 0 && grid[index] !== WALL) {
        grid[index] = 0;
        count--;
      }
    }
  }

  spoutCarry += POUR / STEPS_PER_SECOND;
  while (spoutCarry >= 1) {
    spoutCarry -= 1;
    if (count < MAX_GRAINS) spawn(spoutCol + ((random() * 5) | 0) - 2, 1, color);
  }
  if (pointer.active) {
    pointerCarry += POINTER_POUR / STEPS_PER_SECOND;
    while (pointerCarry >= 1) {
      pointerCarry -= 1;
      if (count < MAX_GRAINS) spawn(pointer.col + ((random() * 3) | 0) - 1, pointer.row, color);
    }
  }

  // A slow wind swings the falling stream.
  const wind = Math.sin(simTime * 0.5) * 0.7 + Math.sin(simTime * 0.23 + 1) * 0.3;
  const drift = wind > 0 ? 1 : -1;
  const driftChance = Math.max(0, (Math.abs(wind) - 0.25) / 0.75) * 0.55;
  const leftToRight = ((simTime * STEPS_PER_SECOND) | 0) % 2 === 0;

  // Bottom-up so a grain moves once per step; the scan direction alternates to keep the
  // piles from leaning to one side.
  for (let row = rows - 2; row >= 1; row--) {
    const start = row * cols;
    for (let scan = 0; scan < cols; scan++) {
      const col = leftToRight ? scan : cols - 1 - scan;
      const index = start + col;
      const value = grid[index];
      if (value === 0) continue;
      const below = index + cols;
      if (grid[below] === 0) {
        const side = below + drift;
        if (driftChance > 0 && col + drift > 0 && col + drift < cols - 1 && grid[side] === 0 && random() < driftChance) {
          grid[side] = value;
        } else {
          grid[below] = value;
        }
        grid[index] = 0;
        continue;
      }
      const first = random() < 0.5 ? 1 : -1;
      let target = below + first;
      if (col + first < 1 || col + first > cols - 2 || grid[target] !== 0) {
        target = below - first;
        if (col - first < 1 || col - first > cols - 2 || grid[target] !== 0) continue;
      }
      grid[target] = value;
      grid[index] = 0;
    }
  }
}

function draw() {
  for (let index = 0; index < total; index++) pixels[index] = lookup[grid[index]];
  offCtx.putImageData(image, 0, 0);
  ctx.clearRect(0, 0, width, height);
  ctx.drawImage(off, 0, 0, cols * cellSize, rows * cellSize);

  // The hopper the sand pours from.
  const mouth = 11 * unit;
  const lip = 46 * unit;
  const y1 = 26 * unit;
  ctx.fillStyle = '#f4ecdc';
  ctx.beginPath();
  ctx.moveTo(spoutX - lip, 0);
  ctx.lineTo(spoutX + lip, 0);
  ctx.lineTo(spoutX + mouth, y1);
  ctx.lineTo(spoutX - mouth, y1);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#17130f';
  ctx.beginPath();
  ctx.moveTo(spoutX - lip + 5 * unit, 0);
  ctx.lineTo(spoutX + lip - 5 * unit, 0);
  ctx.lineTo(spoutX + mouth - 4 * unit, y1 - 5 * unit);
  ctx.lineTo(spoutX - mouth + 4 * unit, y1 - 5 * unit);
  ctx.closePath();
  ctx.fill();

  if (shownGrains !== count || shownPoured !== poured) {
    shownGrains = count;
    shownPoured = poured;
    grainsReadout.textContent = String(count).padStart(4, '0');
    pouredReadout.textContent = String(Math.min(poured, 9999)).padStart(4, '0');
  }
}

hero.addEventListener('pointermove', (event) => {
  const rect = canvas.getBoundingClientRect();
  pointer.col = Math.round((event.clientX - rect.left) / cellSize);
  pointer.row = Math.max(1, Math.min(rows - 2, Math.round((event.clientY - rect.top) / cellSize)));
  pointer.active = true;
});
hero.addEventListener('pointerleave', () => {
  pointer.active = false;
});

let built = false;
new ResizeObserver(() => {
  build(built ? 3 : WARMUP);
  built = true;
}).observe(hero);

let last = performance.now();
let carry = 0;
function frame(now) {
  requestAnimationFrame(frame);
  // The observer that builds the grid fires after this loop has started.
  if (!built) return;
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  carry += dt * STEPS_PER_SECOND;
  let runs = 0;
  while (carry >= 1 && runs < 4) {
    step();
    carry -= 1;
    runs++;
  }
  if (runs === 4) carry = 0;
  draw();
}
requestAnimationFrame(frame);
