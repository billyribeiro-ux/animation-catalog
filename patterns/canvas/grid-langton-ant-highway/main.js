/**
 * Langton's ant on a 320 x 180 torus. Steps run from the wall clock, so the pace
 * is identical at any frame rate. The page warm-starts just before the famous
 * transition (about 10.6k steps) so the chaotic phase is already carved and the
 * emergent diagonal highway begins on screen. Cells live on a 1px-per-cell
 * offscreen canvas updated incrementally, then blitted with smoothing off.
 */

// --- Tunables ---------------------------------------------------------------------------------
const STEPS_PER_SEC = 620; // ant steps per second
const WARM_START = 10600; // steps pre-run before the first paint
const GRID_W = 320; // lattice width
const GRID_H = 180; // lattice height
const VIEW_CELL = 8; // px per cell on screen (the camera follows the ant)
const MAX_STEPS_PER_FRAME = 2600; // catch-up cap so a slow frame never stalls the page
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const stepsEl = document.querySelector('[data-steps]');
const headingEl = document.querySelector('[data-heading]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const HEADING_NAMES = ['N', 'E', 'S', 'W'];

let width = 1;
let height = 1;
let cellPx = VIEW_CELL;
let winW = 160; // visible window in lattice cells
let winH = 90;
const grid = new Uint8Array(GRID_W * GRID_H);
const board = document.createElement('canvas');
board.width = GRID_W;
board.height = GRID_H;
const bctx = board.getContext('2d');
bctx.fillStyle = '#262019';
let antX = GRID_W >> 1;
let antY = GRID_H >> 1;
let dir = 0; // 0 up, 1 right, 2 down, 3 left
let steps = 0;
let blackCells = 0;
let acc = 0;
let lastNow = 0;
let camX = antX;
let camY = antY;

const idx = (x, y) => y * GRID_W + x;

function paintCell(x, y) {
  if (grid[idx(x, y)]) bctx.fillRect(x, y, 1, 1);
  else bctx.clearRect(x, y, 1, 1);
}

function advance() {
  const black = grid[idx(antX, antY)];
  dir = (dir + (black ? 3 : 1)) % 4; // black: left; white: right
  grid[idx(antX, antY)] ^= 1;
  blackCells += grid[idx(antX, antY)] ? 1 : -1;
  paintCell(antX, antY);
  if (dir === 0) antY = (antY - 1 + GRID_H) % GRID_H;
  else if (dir === 1) antX = (antX + 1) % GRID_W;
  else if (dir === 2) antY = (antY + 1) % GRID_H;
  else antX = (antX - 1 + GRID_W) % GRID_W;
  steps++;
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  cellPx = Math.max(VIEW_CELL, width / GRID_W, height / GRID_H);
  winW = Math.min(GRID_W, width / cellPx);
  winH = Math.min(GRID_H, height / cellPx);
}

// warm start: rebuild the board offscreen from the settled lattice
for (let k = 0; k < WARM_START; k++) advance();
for (let y = 0; y < GRID_H; y++) {
  for (let x = 0; x < GRID_W; x++) if (grid[idx(x, y)]) bctx.fillRect(x, y, 1, 1);
}
camX = antX;
camY = antY;

function render(now) {
  if (lastNow === 0) lastNow = now;
  acc += ((now - lastNow) / 1000) * STEPS_PER_SEC;
  lastNow = now;
  let n = Math.min(MAX_STEPS_PER_FRAME, Math.floor(acc));
  acc -= n;
  while (n-- > 0) advance();

  // camera drifts after the ant, clamped to the lattice
  camX += (antX - camX) * 0.14;
  camY += (antY - camY) * 0.14;
  const sx = Math.max(0, Math.min(GRID_W - winW, camX - winW / 2));
  const sy = Math.max(0, Math.min(GRID_H - winH, camY - winH / 2));

  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.clearRect(0, 0, width, height);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(board, sx, sy, winW, winH, 0, 0, width, height);
  ctx.imageSmoothingEnabled = true;
  // the ant itself
  const ax = (antX + 0.5 - sx) * cellPx;
  const ay = (antY + 0.5 - sy) * cellPx;
  ctx.fillStyle = '#cf4a2b';
  ctx.fillRect(ax - cellPx * 0.7, ay - cellPx * 0.7, cellPx * 1.4, cellPx * 1.4);
  ctx.strokeStyle = 'rgba(207, 74, 43, 0.45)';
  ctx.lineWidth = 1;
  ctx.strokeRect(ax - cellPx * 1.6, ay - cellPx * 1.6, cellPx * 3.2, cellPx * 3.2);

  stepsEl.textContent = String(steps).padStart(6, '0');
  headingEl.textContent = HEADING_NAMES[dir];
}

new ResizeObserver(layout).observe(hero);
layout();

function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
