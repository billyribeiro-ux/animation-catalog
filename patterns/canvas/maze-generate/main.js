/**
 * Self-generating maze via iterative depth-first recursive backtracker.
 *
 * The entire carving history and shortest solution path are precomputed deterministically so
 * each frame is a pure function of wall-clock time: progress stays smooth and predictable even
 * under slow frame rates, then highlights the solved route and starts a new seeded maze.
 */

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 24; // maze columns
const ROWS = 16; // maze rows
const STEPS_PER_SEC = 185; // carve and backtrack operations revealed per second
const HOLD_SOLVED = 1.8; // seconds to display the solved spanning-tree path before restarting
const WARMUP = 0.55; // seconds already carved when the page opens
const BASE_SEED = 1337; // starting PRNG seed; increments each cycle
const PALETTE = {
  bg: '#091526',
  grid: 'rgba(121, 167, 217, 0.09)',
  frame: 'rgba(154, 181, 212, 0.28)',
  unvisited: '#0d1e36',
  carved: '#132d52',
  stack: 'rgba(246, 178, 75, 0.22)',
  stackLine: '#f6b24b',
  wall: '#d8e9fc',
  head: '#ffcf6b',
  solved: '#38d9b8',
};
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const copy = document.querySelector('.copy');
const canvas = document.querySelector('[data-canvas]');
const visitedEl = document.querySelector('[data-visited]');
const stackEl = document.querySelector('[data-stack]');
const pctEl = document.querySelector('[data-pct]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const TOTAL = COLS * ROWS;
const DIRS = [
  [0, -1, 1, 4], // top (bit 1), opposite bottom (bit 4)
  [1, 0, 2, 8],  // right (bit 2), opposite left (bit 8)
  [0, 1, 4, 1],  // bottom (bit 4), opposite top (bit 1)
  [-1, 0, 8, 2], // left (bit 8), opposite right (bit 2)
];

let width = 1;
let height = 1;
const board = { x: 0, y: 0, w: 0, h: 0, cell: 24 };

// Cache the precomputed carve sequence for the active cycle seed.
let cachedCycle = -1;
let steps = [];
let solution = [];
let cycleDuration = 5;

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildMazeHistory(seed) {
  const rand = mulberry32(seed);
  const visited = new Uint8Array(TOTAL);
  const open = new Uint8Array(TOTAL); // bitmask of removed walls per cell
  const stack = [0];
  visited[0] = 1;
  const history = [{ type: 'visit', cell: 0, from: -1, bitFrom: 0, bitTo: 0 }];

  while (stack.length > 0) {
    const curr = stack[stack.length - 1];
    const cx = curr % COLS;
    const cy = (curr / COLS) | 0;
    const neighbors = [];

    for (let d = 0; d < 4; d++) {
      const nx = cx + DIRS[d][0];
      const ny = cy + DIRS[d][1];
      if (nx >= 0 && nx < COLS && ny >= 0 && ny < ROWS) {
        const next = ny * COLS + nx;
        if (!visited[next]) neighbors.push([next, DIRS[d][2], DIRS[d][3]]);
      }
    }

    if (neighbors.length > 0) {
      const pick = neighbors[Math.floor(rand() * neighbors.length)];
      const [next, bitFrom, bitTo] = pick;
      visited[next] = 1;
      open[curr] |= bitFrom;
      open[next] |= bitTo;
      stack.push(next);
      history.push({ type: 'carve', cell: next, from: curr, bitFrom, bitTo });
    } else {
      const popped = stack.pop();
      history.push({ type: 'back', cell: popped, from: stack.length ? stack[stack.length - 1] : -1 });
    }
  }

  // BFS shortest path from top-left (0) to bottom-right (TOTAL - 1).
  const parent = new Int32Array(TOTAL).fill(-1);
  const queue = [0];
  parent[0] = 0;
  for (let head = 0; head < queue.length; head++) {
    const curr = queue[head];
    if (curr === TOTAL - 1) break;
    const cx = curr % COLS;
    const cy = (curr / COLS) | 0;
    for (let d = 0; d < 4; d++) {
      if (open[curr] & DIRS[d][2]) {
        const next = (cy + DIRS[d][1]) * COLS + (cx + DIRS[d][0]);
        if (parent[next] === -1) {
          parent[next] = curr;
          queue.push(next);
        }
      }
    }
  }
  const path = [];
  for (let node = TOTAL - 1; node !== 0 && node !== -1; node = parent[node]) {
    path.push(node);
  }
  path.push(0);
  path.reverse();

  steps = history;
  solution = path;
  cycleDuration = steps.length / STEPS_PER_SEC + HOLD_SOLVED;
}

// Reusable typed buffers so render() does zero allocations per frame.
const cellVisited = new Uint8Array(TOTAL);
const cellOpen = new Uint8Array(TOTAL);
const cellInStack = new Uint8Array(TOTAL);
const activeStack = new Int32Array(TOTAL);

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  const side = width >= 960;
  const pad = Math.round(Math.min(width, height) * 0.06);
  const copyRect = copy.getBoundingClientRect();
  const availX = side ? Math.max(width * 0.4, copyRect.right + pad) : pad;
  const availY = side ? pad : Math.round(copyRect.bottom + 20);
  const availW = Math.max(160, width - availX - pad);
  const availH = Math.max(160, height - availY - pad);

  const cell = Math.floor(Math.min(availW / COLS, availH / ROWS));
  board.cell = Math.max(8, cell);
  board.w = board.cell * COLS;
  board.h = board.cell * ROWS;
  board.x = Math.round(availX + (availW - board.w) * 0.5);
  board.y = Math.round(availY + (availH - board.h) * 0.5);
}

function render(now) {
  const totalTime = now + WARMUP;
  if (cachedCycle === -1) {
    buildMazeHistory(BASE_SEED);
    cachedCycle = 0;
  }
  const cycle = Math.floor(totalTime / cycleDuration);
  if (cycle !== cachedCycle) {
    cachedCycle = cycle;
    buildMazeHistory(BASE_SEED + cycle * 97);
  }
  const localTime = totalTime - cycle * cycleDuration;
  const stepCount = Math.min(steps.length, Math.floor(localTime * STEPS_PER_SEC) + 1);
  const solvedT = Math.max(0, Math.min(1, (localTime - steps.length / STEPS_PER_SEC) / (HOLD_SOLVED * 0.55)));

  // Reconstruct maze state up to stepCount without allocations.
  cellVisited.fill(0);
  cellOpen.fill(0);
  cellInStack.fill(0);
  let stackLen = 0;
  let visitedCount = 0;

  for (let i = 0; i < stepCount; i++) {
    const s = steps[i];
    if (s.type === 'visit') {
      cellVisited[s.cell] = 1;
      cellInStack[s.cell] = 1;
      activeStack[stackLen++] = s.cell;
      visitedCount = 1;
    } else if (s.type === 'carve') {
      cellVisited[s.cell] = 1;
      cellInStack[s.cell] = 1;
      cellOpen[s.from] |= s.bitFrom;
      cellOpen[s.cell] |= s.bitTo;
      activeStack[stackLen++] = s.cell;
      visitedCount++;
    } else {
      cellInStack[s.cell] = 0;
      if (stackLen > 0) stackLen--;
    }
  }

  visitedEl.textContent = String(visitedCount).padStart(3, '0');
  stackEl.textContent = String(stackLen).padStart(3, '0');
  pctEl.textContent = `${String(Math.round((visitedCount / TOTAL) * 100)).padStart(2, '0')}%`;

  // Background blueprint grid.
  ctx.fillStyle = PALETTE.bg;
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = PALETTE.grid;
  ctx.lineWidth = 1;
  ctx.beginPath();
  const gridStep = 36;
  for (let gx = 0; gx <= width; gx += gridStep) {
    ctx.moveTo(gx + 0.5, 0);
    ctx.lineTo(gx + 0.5, height);
  }
  for (let gy = 0; gy <= height; gy += gridStep) {
    ctx.moveTo(0, gy + 0.5);
    ctx.lineTo(width, gy + 0.5);
  }
  ctx.stroke();

  const { x: bx, y: by, w: bw, h: bh, cell } = board;

  // Blueprint frame & corner registration ticks.
  ctx.fillStyle = PALETTE.unvisited;
  ctx.fillRect(bx, by, bw, bh);
  ctx.strokeStyle = PALETTE.frame;
  ctx.lineWidth = 1;
  ctx.strokeRect(bx - 10.5, by - 10.5, bw + 21, bh + 21);

  // Fill visited and active-stack cells.
  for (let idx = 0; idx < TOTAL; idx++) {
    if (!cellVisited[idx]) continue;
    const cx = bx + (idx % COLS) * cell;
    const cy = by + ((idx / COLS) | 0) * cell;
    ctx.fillStyle = PALETTE.carved;
    ctx.fillRect(cx, cy, cell, cell);
    if (cellInStack[idx]) {
      ctx.fillStyle = PALETTE.stack;
      ctx.fillRect(cx + 1, cy + 1, cell - 2, cell - 2);
    }
  }

  // Draw active DFS frontier ribbon through the stack.
  if (stackLen > 1) {
    ctx.beginPath();
    for (let i = 0; i < stackLen; i++) {
      const idx = activeStack[i];
      const px = bx + ((idx % COLS) + 0.5) * cell;
      const py = by + (((idx / COLS) | 0) + 0.5) * cell;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.strokeStyle = PALETTE.stackLine;
    ctx.lineWidth = Math.max(2, cell * 0.14);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();
  }

  // Draw maze walls around all visited cells plus the outer blueprint boundary.
  ctx.beginPath();
  ctx.rect(bx, by, bw, bh);
  for (let idx = 0; idx < TOTAL; idx++) {
    if (!cellVisited[idx]) continue;
    const c = idx % COLS;
    const r = (idx / COLS) | 0;
    const x0 = bx + c * cell;
    const y0 = by + r * cell;
    const mask = cellOpen[idx];
    if (!(mask & 1)) {
      ctx.moveTo(x0, y0);
      ctx.lineTo(x0 + cell, y0);
    }
    if (!(mask & 2)) {
      ctx.moveTo(x0 + cell, y0);
      ctx.lineTo(x0 + cell, y0 + cell);
    }
    if (!(mask & 4)) {
      ctx.moveTo(x0, y0 + cell);
      ctx.lineTo(x0 + cell, y0 + cell);
    }
    if (!(mask & 8)) {
      ctx.moveTo(x0, y0);
      ctx.lineTo(x0, y0 + cell);
    }
  }
  ctx.strokeStyle = PALETTE.wall;
  ctx.lineWidth = Math.max(1.5, cell * 0.085);
  ctx.lineCap = 'square';
  ctx.stroke();

  // Active carver head beacon.
  if (stackLen > 0) {
    const head = activeStack[stackLen - 1];
    const hx = bx + ((head % COLS) + 0.5) * cell;
    const hy = by + (((head / COLS) | 0) + 0.5) * cell;
    ctx.fillStyle = PALETTE.head;
    ctx.beginPath();
    ctx.arc(hx, hy, cell * 0.28, 0, Math.PI * 2);
    ctx.fill();
  }

  // Solved shortest path once carving completes.
  if (solvedT > 0 && solution.length > 1) {
    const count = Math.max(2, Math.floor(solution.length * solvedT));
    ctx.beginPath();
    for (let i = 0; i < count; i++) {
      const idx = solution[i];
      const px = bx + ((idx % COLS) + 0.5) * cell;
      const py = by + (((idx / COLS) | 0) + 0.5) * cell;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.strokeStyle = PALETTE.solved;
    ctx.lineWidth = Math.max(2.5, cell * 0.22);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
}

new ResizeObserver(() => {
  layout();
  render(performance.now() / 1000);
}).observe(hero);

layout();
render(0);

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
