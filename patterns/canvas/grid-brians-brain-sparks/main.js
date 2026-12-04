/**
 * Brian's Brain: a three-state cellular automaton (off -> firing -> refractory,
 * with an off cell igniting where exactly two of its eight neighbours fire).
 * Random soups never settle: ships and spark fronts keep racing across a torus.
 * The lattice lives on a 1px-per-cell offscreen that is redrawn only when a
 * generation advances, then blitted twice for a cheap bloom.
 */

// --- Tunables ---------------------------------------------------------------------------------
const GEN_MS = 115; // milliseconds per generation
const GRID_W = 176; // lattice width in cells
const GRID_H = 92; // lattice height in cells
const SEED_DENSITY = 0.28; // fraction of firing cells in the initial soup
const WARM_GENS = 60; // generations pre-run before the first paint
const GLOW_ALPHA = 0.34; // opacity of the bloom pass
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const genEl = document.querySelector('[data-gen]');
const fireEl = document.querySelector('[data-fire]');
const refEl = document.querySelector('[data-ref]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let cellW = 7;
let cellH = 7;
let offX = 0;
let offY = 0;
const OFF = 0;
const ON = 1;
const COOL = 2;
let grid = new Uint8Array(GRID_W * GRID_H);
let gen = 0;
let firing = 0;
let refractory = 0;
let nextGenAt = 0;
let starved = 0;
let dirty = true;

let seed = 90210;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const board = document.createElement('canvas');
board.width = GRID_W;
board.height = GRID_H;
const bctx = board.getContext('2d');

const idx = (x, y) => y * GRID_W + x;

function soup() {
  for (let i = 0; i < GRID_W * GRID_H; i++) grid[i] = random() < SEED_DENSITY ? ON : OFF;
}

function sprinkle() {
  for (let k = 0; k < 16; k++) {
    const x = Math.floor((GRID_W / 4) + random() * (GRID_W / 2));
    const y = Math.floor((GRID_H / 4) + random() * (GRID_H / 2));
    grid[idx(x, y)] = ON;
  }
}

function step() {
  const next = new Uint8Array(GRID_W * GRID_H);
  firing = 0;
  refractory = 0;
  for (let y = 0; y < GRID_H; y++) {
    for (let x = 0; x < GRID_W; x++) {
      const state = grid[idx(x, y)];
      if (state === ON) {
        next[idx(x, y)] = COOL;
        refractory++;
      } else if (state === COOL) {
        next[idx(x, y)] = OFF;
      } else {
        let count = 0;
        for (let dy = -1; dy <= 1; dy++) {
          const yy = (y + dy + GRID_H) % GRID_H;
          for (let dx = -1; dx <= 1; dx++) {
            if (!dx && !dy) continue;
            if (grid[idx((x + dx + GRID_W) % GRID_W, yy)] === ON) count++;
          }
        }
        if (count === 2) {
          next[idx(x, y)] = ON;
          firing++;
        }
      }
    }
  }
  grid = next;
  gen++;
  dirty = true;
  if (firing < 10) {
    starved++;
    if (starved > 15) {
      sprinkle();
      starved = 0;
    }
  } else {
    starved = 0;
  }
}

function redraw() {
  bctx.clearRect(0, 0, GRID_W, GRID_H);
  bctx.fillStyle = 'rgb(216, 242, 255)';
  for (let i = 0; i < GRID_W * GRID_H; i++) if (grid[i] === ON) bctx.fillRect(i % GRID_W, (i / GRID_W) | 0, 1, 1);
  bctx.fillStyle = 'rgb(46, 106, 168)';
  for (let i = 0; i < GRID_W * GRID_H; i++) if (grid[i] === COOL) bctx.fillRect(i % GRID_W, (i / GRID_W) | 0, 1, 1);
  dirty = false;
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  cellW = width / GRID_W;
  cellH = height / GRID_H;
  offX = 0;
  offY = 0;
}

function render(now) {
  const t = now / 1000;
  if (nextGenAt === 0) nextGenAt = now + 300;
  let guard = 0;
  while (now >= nextGenAt && guard < 5) {
    step();
    nextGenAt += GEN_MS;
    guard++;
  }
  if (now >= nextGenAt) nextGenAt = now + GEN_MS;
  if (dirty) redraw();

  ctx.clearRect(0, 0, width, height);
  ctx.imageSmoothingEnabled = true;
  ctx.globalAlpha = GLOW_ALPHA;
  ctx.drawImage(board, offX - 3, offY - 3, cellW * GRID_W + 6, cellH * GRID_H + 6);
  ctx.globalAlpha = 1;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(board, offX, offY, cellW * GRID_W, cellH * GRID_H);
  ctx.imageSmoothingEnabled = true;

  genEl.textContent = String(gen % 10000).padStart(4, '0');
  fireEl.textContent = String(firing).padStart(3, '0');
  refEl.textContent = String(refractory).padStart(3, '0');
}

function layoutAll() {
  layout();
  soup();
  for (let k = 0; k < WARM_GENS; k++) step();
  redraw();
}

new ResizeObserver(layout).observe(hero);
layoutAll();

function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
