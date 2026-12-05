/**
 * Self-avoiding walk.
 *
 * The walk is a stack of visited lattice cells. On a forward step it picks a random unvisited
 * orthogonal neighbour (biased to continue straight); with none available it pops back along
 * its own stack, recording each retreated edge as a faint "dead end" stub. When the stack is
 * empty the walk restarts at a new origin, leaving the finished line as a fading ghost. All
 * pacing is driven from wall-clock accumulation, so the walk advances the same number of
 * steps per second however slowly the page is painted.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CELL = 34; // lattice cell size, px
const GROW_MS = 21; // ms between forward steps
const BACKTRACK_MS = 13; // ms between backtrack ticks
const POPS_PER_TICK = 3; // cells unwound per backtrack tick
const STRAIGHT_BIAS = 0.56; // chance of continuing straight when free
const FADE_TIME = 1.3; // seconds the previous walk's ghost lingers
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const runEl = document.querySelector('[data-run]');
const bestEl = document.querySelector('[data-best]');
const nEl = document.querySelector('[data-n]');

let seed = 0xc0ffee;
const rng = () => {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
};

let W = 1;
let H = 1;
let cols = 2;
let rows = 2;
let ox = 0;
let oy = 0;
let paper = null;

// Walk state.
let visited = new Uint8Array(1);
let stack = new Int32Array(1);
let sp = 0;
let stubs = new Float32Array(4);
let stubCount = 0;
let prevStubCount = 0; // stubs from earlier runs fade out after each restart
let mode = 0; // 0 = grow, 1 = backtrack
let restarts = 0;
let best = 0;
let restartT = 0;
let acc = 0;

const cx = (cell) => ox + ((cell % cols) + 0.5) * CELL;
const cy = (cell) => oy + (((cell / cols) | 0) + 0.5) * CELL;

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  cols = Math.max(3, Math.floor(W / CELL));
  rows = Math.max(3, Math.floor(H / CELL));
  ox = (W - cols * CELL) / 2;
  oy = (H - rows * CELL) / 2;

  visited = new Uint8Array(cols * rows);
  stack = new Int32Array(cols * rows + 1);
  stubs = new Float32Array(cols * rows * 24);
  stubCount = 0;
  prevStubCount = 0;
  sp = 0;
  mode = 0;
  restarts = 0;
  best = 0;
  acc = 0;
  updateReadout();
  spawnWalk(true);
  paintPaper();
}

function paintPaper() {
  paper = document.createElement('canvas');
  paper.width = canvas.width;
  paper.height = canvas.height;
  const p = paper.getContext('2d');
  p.setTransform(DPR, 0, 0, DPR, 0, 0);
  p.fillStyle = '#f2eee1';
  p.fillRect(0, 0, W, H);
  p.strokeStyle = 'rgba(148, 138, 106, 0.28)';
  p.lineWidth = 1;
  p.beginPath();
  for (let c = 0; c <= cols; c++) {
    const x = Math.round(ox + c * CELL) + 0.5;
    p.moveTo(x, oy);
    p.lineTo(x, oy + rows * CELL);
  }
  for (let r = 0; r <= rows; r++) {
    const y = Math.round(oy + r * CELL) + 0.5;
    p.moveTo(ox, y);
    p.lineTo(ox + cols * CELL, y);
  }
  p.stroke();
  // Margin rule, like a notebook page.
  p.strokeStyle = 'rgba(194, 73, 29, 0.35)';
  p.lineWidth = 1.5;
  p.beginPath();
  p.moveTo(Math.round(ox + cols * CELL * 0.18) + 0.5, oy - 8);
  p.lineTo(Math.round(ox + cols * CELL * 0.18) + 0.5, oy + rows * CELL + 8);
  p.stroke();
}

function updateReadout() {
  runEl.textContent = String(sp).padStart(4, '0');
  bestEl.textContent = String(best).padStart(4, '0');
  nEl.textContent = String(restarts).padStart(2, '0');
}

function spawnWalk(first) {
  if (!first) restarts++;
  visited.fill(0);
  // Stubs from earlier runs stay on record and fade after the restart; compact if they pile up.
  if (stubCount > cols * rows * 3) {
    const keep = stubCount - cols * rows;
    stubs.copyWithin(0, keep * 4, stubCount * 4);
    stubCount -= keep;
    prevStubCount = Math.max(0, prevStubCount - keep);
  }
  prevStubCount = stubCount;
  sp = 0;
  // Begin in the open paper, clear of the headline.
  const ocol = ((0.34 + rng() * 0.44) * cols) | 0;
  const orow = ((0.34 + rng() * 0.44) * rows) | 0;
  const origin = orow * cols + ocol;
  visited[origin] = 1;
  stack[sp++] = origin;
  mode = 0;
  restartT = performance.now() / 1000;
  updateReadout();
}

const dirsX = [0, 1, 0, -1];
const dirsY = [-1, 0, 1, 0];

function step() {
  if (mode === 0) {
    const cell = stack[sp - 1];
    const col = cell % cols;
    const row = (cell / cols) | 0;
    // Straight direction, as a dir index, from the previous step.
    let straight = -1;
    if (sp >= 2) {
      const pc = stack[sp - 2];
      const dx = (cell % cols) - (pc % cols);
      const dy = ((cell / cols) | 0) - ((pc / cols) | 0);
      for (let d = 0; d < 4; d++) if (dirsX[d] === dx && dirsY[d] === dy) straight = d;
    }
    let pick = -1;
    if (straight >= 0 && rng() < STRAIGHT_BIAS) {
      const nc = col + dirsX[straight];
      const nr = row + dirsY[straight];
      if (nc >= 0 && nc < cols && nr >= 0 && nr < rows) {
        const cand = nr * cols + nc;
        if (!visited[cand]) pick = cand;
      }
    }
    if (pick < 0) {
      const start = (rng() * 4) | 0;
      for (let k = 0; k < 4; k++) {
        const d = (start + k) % 4;
        const nc = col + dirsX[d];
        const nr = row + dirsY[d];
        if (nc < 0 || nc >= cols || nr < 0 || nr >= rows) continue;
        const cand = nr * cols + nc;
        if (!visited[cand]) {
          pick = cand;
          break;
        }
      }
    }
    if (pick < 0) {
      mode = 1;
      return;
    }
    visited[pick] = 1;
    stack[sp++] = pick;
    if (sp > best) {
      best = sp;
      bestEl.textContent = String(best).padStart(4, '0');
    }
    runEl.textContent = String(sp).padStart(4, '0');
  } else {
    for (let k = 0; k < POPS_PER_TICK; k++) {
      if (sp <= 1) {
        spawnWalk(false);
        return;
      }
      const cell = stack[--sp];
      const parent = stack[sp - 1];
      stubs[stubCount * 4] = cx(cell);
      stubs[stubCount * 4 + 1] = cy(cell);
      stubs[stubCount * 4 + 2] = cx(parent);
      stubs[stubCount * 4 + 3] = cy(parent);
      stubCount++;
      runEl.textContent = String(sp).padStart(4, '0');
    }
  }
}

function strokeStack(arr, len) {
  if (len < 2) return;
  ctx.beginPath();
  ctx.moveTo(cx(arr[0]), cy(arr[0]));
  for (let i = 1; i < len; i++) ctx.lineTo(cx(arr[i]), cy(arr[i]));
  ctx.stroke();
}

let last = performance.now() / 1000;

function frame() {
  const now = performance.now() / 1000;
  let dt = now - last;
  last = now;
  if (dt > 0.15) dt = 0.15;
  acc += dt * 1000;
  const interval = mode === 0 ? GROW_MS : BACKTRACK_MS;
  let guard = 40;
  while (acc >= interval && guard-- > 0) {
    acc -= interval;
    step();
  }

  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(paper, 0, 0, W, H);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Dead-end stubs: older runs fade out after a restart, this run's stay steady.
  ctx.lineWidth = 2;
  const ghost = Math.max(0, 1 - (now - restartT) / FADE_TIME);
  if (prevStubCount > 0 && ghost > 0) {
    ctx.strokeStyle = `rgba(194, 73, 29, ${(ghost * 0.28).toFixed(3)})`;
    ctx.beginPath();
    for (let i = 0; i < prevStubCount; i++) {
      ctx.moveTo(stubs[i * 4], stubs[i * 4 + 1]);
      ctx.lineTo(stubs[i * 4 + 2], stubs[i * 4 + 3]);
    }
    ctx.stroke();
  }
  if (stubCount > prevStubCount) {
    ctx.strokeStyle = 'rgba(194, 73, 29, 0.28)';
    ctx.beginPath();
    for (let i = prevStubCount; i < stubCount; i++) {
      ctx.moveTo(stubs[i * 4], stubs[i * 4 + 1]);
      ctx.lineTo(stubs[i * 4 + 2], stubs[i * 4 + 3]);
    }
    ctx.stroke();
  }

  // The live walk.
  ctx.strokeStyle = '#1e2334';
  ctx.lineWidth = CELL * 0.3;
  strokeStack(stack, sp);

  // Head: pulsing node on the current cell.
  const hx = cx(stack[sp - 1]);
  const hy = cy(stack[sp - 1]);
  const pulse = 1.5 * Math.sin(now * 6);
  ctx.fillStyle = '#c2491d';
  ctx.beginPath();
  ctx.arc(hx, hy, 4.6 + pulse * 0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(194, 73, 29, 0.5)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(hx, hy, 8 + pulse, 0, Math.PI * 2);
  ctx.stroke();

  // Spawn ring right after a restart.
  const sinceSpawn = now - restartT;
  if (sinceSpawn < 0.4) {
    const k = sinceSpawn / 0.4;
    ctx.strokeStyle = `rgba(30, 35, 52, ${(0.5 * (1 - k)).toFixed(3)})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(hx, hy, 6 + k * 26, 0, Math.PI * 2);
    ctx.stroke();
  }

  requestAnimationFrame(frame);
}

layout();
requestAnimationFrame(frame);
window.addEventListener('resize', layout);
