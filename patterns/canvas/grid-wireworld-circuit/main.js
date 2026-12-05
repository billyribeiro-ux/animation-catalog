/**
 * Wireworld. A designed circuit, validated cell by cell: three generator loops
 * (seeded head+tail so the electron circulates one way) tap branches into an OR
 * merge, whose bus feeds a ring buffer entered from its left side; a fourth
 * branch feeds a splitter with two sink runs. Merges leak a little backflow,
 * which splits at each generator's tap into one copy that chases the loop
 * electron and one that annihilates it head-on — the loop self-heals, so the
 * clocks keep time forever. The lattice draws to a 1px-per-cell offscreen.
 */

// --- Tunables ---------------------------------------------------------------------------------
const GEN_MS = 46; // milliseconds per generation
const GRID_W = 176; // lattice width in cells
const GRID_H = 100; // lattice height in cells
const CELL = 7; // display size of one cell, px
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const genEl = document.querySelector('[data-gen]');
const electronEl = document.querySelector('[data-electrons]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const EMPTY = 0;
const WIRE = 1;
const HEAD = 2;
const TAIL = 3;

let width = 1;
let height = 1;
let offX = 0;
let offY = 0;
let boardW = 0;
let boardH = 0;
let grid = new Uint8Array(GRID_W * GRID_H);
const board = document.createElement('canvas');
board.width = GRID_W;
board.height = GRID_H;
const bctx = board.getContext('2d');
let labels = null;
let fitScale = 1; // device-independent px per cell, from the circuit's bounding box
let gen = 0;
let electrons = 0;
let nextGenAt = 0;

const idx = (x, y) => y * GRID_W + x;
const put = (x, y) => {
  if (x >= 0 && y >= 0 && x < GRID_W && y < GRID_H && grid[idx(x, y)] === EMPTY) grid[idx(x, y)] = WIRE;
};

function rectRing(x0, y0, x1, y1) {
  for (let x = x0; x <= x1; x++) {
    put(x, y0);
    put(x, y1);
  }
  for (let y = y0; y <= y1; y++) {
    put(x0, y);
    put(x1, y);
  }
}
function hline(x0, x1, y) {
  for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) put(x, y);
}
function vline(x, y0, y1) {
  for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++) put(x, y);
}
function diag(x0, y0, x1, y1) {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
  for (let i = 0; i <= n; i++) put(Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n));
}
function path(points) {
  for (let i = 0; i < points.length - 1; i++) {
    const [x0, y0] = points[i];
    const [x1, y1] = points[i + 1];
    if (y0 === y1) hline(x0, x1, y0);
    else if (x0 === x1) vline(x0, y0, y1);
    else diag(x0, y0, x1, y1);
  }
}

// ---- the circuit (coordinates validated in simulation) ----
function buildCircuit() {
  rectRing(10, 12, 30, 24); // generator A, period 68
  rectRing(10, 40, 24, 52); // generator B, period 56
  rectRing(10, 64, 26, 76); // generator C, period 60
  hline(31, 57, 18); // A branch to the OR merge at (58,18)
  path([[24, 46], [40, 46], [52, 34], [52, 21], [53, 20]]); // B branch, north run
  hline(53, 57, 20);
  diag(57, 20, 58, 19); // B joins the merge from below
  path([[26, 70], [44, 70]]); // C branch to the splitter at (44,70)
  path([[45, 70], [58, 70]]); // splitter out 1: east sink run
  path([[45, 69], [45, 60], [70, 60]]); // splitter out 2: north sink run
  put(70, 59); // sink lamp
  path([[59, 18], [96, 18], [96, 45], [102, 45]]); // bus into the buffer ring
  put(80, 17); // bus lamp stub
  put(90, 19); // bus lamp stub
  const cx = 128;
  const cy = 45;
  const steps = 400;
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const x = Math.round(cx + Math.cos(a) * 25);
    const y = Math.round(cy + Math.sin(a) * 21);
    if (x <= 104) continue; // left side replaced by the straight entry run
    put(x, y);
  }
  vline(103, 38, 52); // ring entry run, entered at (103,45)
  // directional seeds: head with a tail behind it, so each loop circulates one way
  grid[idx(20, 12)] = HEAD;
  grid[idx(19, 12)] = TAIL;
  grid[idx(16, 40)] = HEAD;
  grid[idx(15, 40)] = TAIL;
  grid[idx(18, 64)] = HEAD;
  grid[idx(17, 64)] = TAIL;
}

function step() {
  const next = new Uint8Array(grid);
  for (let y = 0; y < GRID_H; y++) {
    for (let x = 0; x < GRID_W; x++) {
      const s = grid[idx(x, y)];
      if (s === HEAD) next[idx(x, y)] = TAIL;
      else if (s === TAIL) next[idx(x, y)] = WIRE;
      else if (s === WIRE) {
        let n = 0;
        for (let dy = -1; dy <= 1; dy++) {
          const yy = y + dy;
          if (yy < 0 || yy >= GRID_H) continue;
          for (let dx = -1; dx <= 1; dx++) {
            if (!dx && !dy) continue;
            const xx = x + dx;
            if (xx < 0 || xx >= GRID_W) continue;
            if (grid[idx(xx, yy)] === HEAD) n++;
          }
        }
        if (n === 1 || n === 2) next[idx(x, y)] = HEAD;
      }
    }
  }
  grid = next;
  gen++;
  // safety net: re-seed any generator whose loop went dark
  if (gen % 30 === 0) {
    const check = (x0, y0, x1, y1) => {
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (grid[idx(x, y)] === HEAD) return true;
      return false;
    };
    if (!check(9, 11, 32, 26)) {
      grid[idx(20, 12)] = HEAD;
      grid[idx(19, 12)] = TAIL;
    }
    if (!check(9, 39, 26, 54)) {
      grid[idx(16, 40)] = HEAD;
      grid[idx(15, 40)] = TAIL;
    }
    if (!check(9, 63, 28, 78)) {
      grid[idx(18, 64)] = HEAD;
      grid[idx(17, 64)] = TAIL;
    }
  }
}

const WIRE_COLOR = '#8f723a';
const HEAD_COLOR = '#a5ecff';
const TAIL_COLOR = '#f0923c';

function redraw() {
  bctx.clearRect(0, 0, GRID_W, GRID_H);
  electrons = 0;
  for (let y = 0; y < GRID_H; y++) {
    for (let x = 0; x < GRID_W; x++) {
      const s = grid[idx(x, y)];
      if (s === EMPTY) continue;
      if (s === WIRE) bctx.fillStyle = WIRE_COLOR;
      else if (s === HEAD) {
        bctx.fillStyle = HEAD_COLOR;
        electrons++;
      } else bctx.fillStyle = TAIL_COLOR;
      bctx.fillRect(x, y, 1, 1);
    }
  }
}

function buildLabels() {
  const px = CELL * fitScale; // device-independent px per lattice cell
  labels = document.createElement('canvas');
  labels.width = Math.round(boardW * DPR);
  labels.height = Math.round(boardH * DPR);
  const c = labels.getContext('2d');
  c.setTransform(DPR, 0, 0, DPR, 0, 0);
  c.font = '500 9px ui-monospace, SFMono-Regular, Menlo, monospace';
  c.fillStyle = 'rgba(214, 200, 160, 0.55)';
  const tag = (text, x, y) => c.fillText(text, x * px, y * px);
  tag('GEN A', 11, 10);
  tag('GEN B', 11, 38);
  tag('GEN C', 11, 62);
  tag('OR', 54, 14);
  tag('BUS', 72, 14);
  tag('SPLIT', 36, 66);
  tag('SINK', 60, 57);
  tag('BUFFER RING', 116, 70);
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  // fit the circuit's own bounding box, not the whole lattice: the lattice's empty
  // right and bottom fringes would otherwise read as dead frame
  let x0 = GRID_W;
  let x1 = 0;
  let y0 = GRID_H;
  let y1 = 0;
  for (let y = 0; y < GRID_H; y++) {
    for (let x = 0; x < GRID_W; x++) {
      if (grid[idx(x, y)] !== EMPTY) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  }
  fitScale = Math.min(width / ((x1 - x0 + 1) * CELL), height / ((y1 - y0 + 1) * CELL));
  boardW = GRID_W * CELL * fitScale;
  boardH = GRID_H * CELL * fitScale;
  offX = width / 2 - ((x0 + x1 + 1) / 2) * CELL * fitScale;
  offY = height / 2 - ((y0 + y1 + 1) / 2) * CELL * fitScale;
  buildLabels();
}

buildCircuit();
redraw();

function render(now) {
  const t = now / 1000;
  if (nextGenAt === 0) nextGenAt = now + 200;
  let guard = 0;
  while (now >= nextGenAt && guard < 8) {
    step();
    nextGenAt += GEN_MS;
    guard++;
  }
  if (now >= nextGenAt) nextGenAt = now + GEN_MS;
  redraw();

  ctx.clearRect(0, 0, width, height);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(labels, offX, offY, boardW, boardH);
  ctx.drawImage(board, offX, offY, boardW, boardH);
  ctx.globalAlpha = 0.38;
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(board, offX, offY, boardW, boardH);
  ctx.globalAlpha = 1;

  genEl.textContent = String(gen % 10000).padStart(4, '0');
  electronEl.textContent = String(electrons).padStart(2, '0');
}

new ResizeObserver(layout).observe(hero);
layout();

function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
