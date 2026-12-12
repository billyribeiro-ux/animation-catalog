/**
 * Cellular-automaton emergent word.
 *
 * A field of cells boils as Conway's Game of Life. From BOIL_END an annealing pass runs
 * beside the rules: each generation, every unpinned cell may lock to its value in a target
 * bitmap of the headline, the word's own cells locking first. The churn freezes outward
 * until every cell is pinned and the field rests as a fixed attractor that spells the word.
 * Nothing is tweened, and the evolution is deterministic from SEED, so every load plays the
 * same run. The frame callback's milliseconds are divided by 1000 once, where the clock is
 * made, and the simulation advances in fixed 0.1 s generations counted off that clock.
 */

// --- Tunables ---------------------------------------------------------------------------------
const WORD = 'ORDER';      // the headline the field settles into
const TICK = 0.1;          // seconds per Life generation
const BOIL_END = 2.8;      // seconds of pure churn before annealing begins
const CONVERGE_END = 5.2;  // seconds at which every cell is pinned and the field is frozen
const FILL = 0.47;         // initial share of live cells in the soup
const SEED = 1337;         // fixed seed: the run is identical on every load
const CELL = 6;            // logical px per cell
const WORD_SHARE = 0.9;    // word width as a share of the grid width
// ---------------------------------------------------------------------------------------------

const field = document.querySelector('[data-field]');
const canvas = document.querySelector('[data-canvas]');
const genEl = document.querySelector('[data-gen]');
const settledEl = document.querySelector('[data-settled]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 0;
let H = 0;
let cols = 0;
let rows = 0;
let cs = CELL;
let ox = 0;
let oy = 0;
let grid = null;
let nextGrid = null;
let pinned = null;
let target = null;
let image = null;
let off = null;
let offCtx = null;
let gen = 0;
let simTime = 0;
let pinCount = 0;
let targetBuilt = false;
let snapped = false;
let clock0 = null;
let lastT = 0;
let acc = 0;

function mulberry32(seed) {
  let a = seed | 0;
  return function next() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const random = mulberry32(SEED);

function layout() {
  const box = field.getBoundingClientRect();
  W = Math.max(320, Math.round(box.width));
  H = Math.max(200, Math.round(box.height));
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.imageSmoothingEnabled = false;
  if (!cols) {
    cols = Math.max(96, Math.floor(W / CELL));
    rows = Math.max(48, Math.floor(H / CELL));
    const n = cols * rows;
    grid = new Uint8Array(n);
    nextGrid = new Uint8Array(n);
    pinned = new Uint8Array(n);
    target = new Uint8Array(n);
    image = new ImageData(cols, rows);
    off = document.createElement('canvas');
    off.width = cols;
    off.height = rows;
    offCtx = off.getContext('2d');
    for (let i = 0; i < n; i++) grid[i] = random() < FILL ? 1 : 0;
  }
  cs = Math.min(W / cols, H / rows);
  ox = (W - cols * cs) / 2;
  oy = (H - rows * cs) / 2;
}

// Render the headline into a target bitmap at grid resolution, 4x supersampled so the
// letterforms stay clean, then drop any isolated speck so only real strokes remain.
function buildTarget() {
  const s = 4;
  const prog = document.createElement('canvas');
  prog.width = cols * s;
  prog.height = rows * s;
  const o = prog.getContext('2d');
  o.fillStyle = '#000';
  o.textAlign = 'center';
  o.textBaseline = 'middle';
  const family = 'Inter, "Helvetica Neue", Arial, sans-serif';
  let size = Math.round(rows * 0.58) * s;
  try {
    o.letterSpacing = `${Math.round(size * 0.09)}px`;
  } catch (e) {
    /* letterSpacing unsupported: the width loop below keeps the fit safe anyway */
  }
  o.font = `900 ${size}px ${family}`;
  let guard = 0;
  while (o.measureText(WORD).width > cols * s * WORD_SHARE && guard++ < 80) {
    size -= 4;
    o.font = `900 ${size}px ${family}`;
  }
  o.fillText(WORD, (cols * s) / 2, (rows * s) / 2 + size * 0.02);
  const data = o.getImageData(0, 0, cols * s, rows * s).data;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      let sum = 0;
      for (let dy = 0; dy < s; dy++) {
        const rowOff = (r * s + dy) * cols * s + c * s;
        for (let dx = 0; dx < s; dx++) sum += data[(rowOff + dx) * 4 + 3];
      }
      target[r * cols + c] = sum / (s * s) > 110 ? 1 : 0;
    }
  }
  for (let r = 1; r < rows - 1; r++) {
    for (let c = 1; c < cols - 1; c++) {
      const i = r * cols + c;
      if (!target[i]) continue;
      const nb = target[i - 1] + target[i + 1] + target[i - cols] + target[i + cols];
      if (nb === 0) target[i] = 0;
    }
  }
  targetBuilt = true;
}

// One Conway generation plus the annealing pass. Word cells pin sooner than the substrate,
// so the headline solidifies while the field around it is still boiling.
function lifeStep() {
  const u = targetBuilt
    ? Math.max(0, Math.min(1, (simTime - BOIL_END) / (CONVERGE_END - BOIL_END)))
    : 0;
  const qBg = 0.24 * Math.pow(u, 0.78);
  const qWord = Math.min(1, qBg * 3.6);
  for (let r = 0; r < rows; r++) {
    const rUp = ((r - 1 + rows) % rows) * cols;
    const rMid = r * cols;
    const rDn = ((r + 1) % rows) * cols;
    for (let c = 0; c < cols; c++) {
      const cLf = (c - 1 + cols) % cols;
      const cRt = (c + 1) % cols;
      const i = rMid + c;
      if (pinned[i]) {
        nextGrid[i] = target[i];
        continue;
      }
      const n =
        grid[rUp + cLf] + grid[rUp + c] + grid[rUp + cRt] +
        grid[rMid + cLf] + grid[rMid + cRt] +
        grid[rDn + cLf] + grid[rDn + c] + grid[rDn + cRt];
      let v = grid[i] === 1 ? (n === 2 || n === 3 ? 1 : 0) : n === 3 ? 1 : 0;
      if (u > 0) {
        const q = target[i] === 1 ? qWord : qBg;
        if (q > 0 && random() < q) {
          v = target[i];
          pinned[i] = 1;
          pinCount++;
        }
      }
      nextGrid[i] = v;
    }
  }
  const swap = grid;
  grid = nextGrid;
  nextGrid = swap;
  simTime += TICK;
  gen = Math.round(simTime / TICK);
}

// Final sweep: at CONVERGE_END any straggler locks, so the last frame is truly frozen.
function snapFrozen() {
  for (let i = 0; i < grid.length; i++) {
    if (!pinned[i]) {
      pinned[i] = 1;
      pinCount++;
    }
    grid[i] = target[i];
  }
  snapped = true;
}

function render() {
  const data = image.data;
  for (let i = 0; i < grid.length; i++) {
    const o = i * 4;
    if (grid[i] === 1) {
      data[o] = 38;
      data[o + 1] = 34;
      data[o + 2] = 26;
      data[o + 3] = 255;
    } else if (pinned[i] === 1) {
      data[o] = 189;
      data[o + 1] = 174;
      data[o + 2] = 143;
      data[o + 3] = 255;
    } else {
      data[o + 3] = 0;
    }
  }
  offCtx.putImageData(image, 0, 0);
  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(off, ox, oy, cols * cs, rows * cs);
}

function frame(nowMs) {
  if (clock0 === null) {
    clock0 = nowMs;
    lastT = 0;
  }
  const t = (nowMs - clock0) / 1000; // the clock is made here, in seconds, once
  const dt = t - lastT;
  lastT = t;
  if (dt > 0 && simTime < CONVERGE_END) {
    acc += Math.min(dt, 0.3);
    let steps = 0;
    while (acc >= TICK && steps < 8 && simTime < CONVERGE_END) {
      lifeStep();
      acc -= TICK;
      steps++;
    }
  }
  if (simTime >= CONVERGE_END && !snapped) snapFrozen();
  render();
  genEl.textContent = String(Math.min(gen, 52)).padStart(3, '0');
  settledEl.textContent = String(Math.round((pinCount / (cols * rows)) * 100)).padStart(3, '0');
  requestAnimationFrame(frame);
}

layout();
window.addEventListener('resize', layout);
render();
genEl.textContent = '000';
settledEl.textContent = '000';
requestAnimationFrame(frame);
document.fonts.ready.then(() => {
  buildTarget();
});
