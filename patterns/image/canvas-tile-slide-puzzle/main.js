/**
 * Sliding-tile puzzle. A 3x3 tray holds eight tiles cut from the photograph plus one gap.
 * The whole performance is a pure function of the clock: a fixed sequence of legal slides
 * scrambles the tray, it rests, then the same sequence played backwards solves it and the
 * tray rests again before looping. The in-flight tile interpolates between its two cells
 * with an eased slide, lifted slightly with a shadow like a finger pushing it.
 */

// --- Tunables ---------------------------------------------------------------------------------
const IMAGE = '/assets/abstract-07.jpg';
const GRID = 3; // 3x3 tray
const SCRAMBLE_MOVES = 16; // legal slides out from the solved tray
const MOVE = 0.3; // seconds one slide takes
const HOLD_START = 0.45; // solved hold before the scramble begins
const HOLD_SCRAMBLED = 1.1; // rest after shuffling
const HOLD_SOLVED = 2.2; // rest before the loop restarts
const GAP = 3; // px between tiles
const LIFT = 1.035; // scale of the tile in flight
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const movesOut = document.querySelector('[data-moves]');
const phaseOut = document.querySelector('[data-phase]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const BLANK = GRID * GRID - 1;
const N_MOVES = SCRAMBLE_MOVES;
const LOOP =
  HOLD_START + N_MOVES * MOVE + HOLD_SCRAMBLED + N_MOVES * MOVE + HOLD_SOLVED;

let width = 0;
let cell = 0;
let picture = null;
let seq = []; // scramble moves: {from, to}
let states = []; // board after k scramble moves
let solveStates = []; // board after k solve moves
let lastPhase = '';
let lastMoves = -1;

let seed = 555;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

function solvedBoard() {
  const b = new Array(GRID * GRID);
  for (let i = 0; i < GRID * GRID; i++) b[i] = i;
  return b;
}

function slide(board, from, to) {
  const next = board.slice();
  next[to] = next[from];
  next[from] = BLANK;
  return next;
}

function neighbours(cellIndex) {
  const r = Math.floor(cellIndex / GRID);
  const c = cellIndex % GRID;
  const out = [];
  if (r > 0) out.push(cellIndex - GRID);
  if (r < GRID - 1) out.push(cellIndex + GRID);
  if (c > 0) out.push(cellIndex - 1);
  if (c < GRID - 1) out.push(cellIndex + 1);
  return out;
}

function choreograph() {
  // Random legal walk out from the solved tray; no immediate undo.
  seed = 555;
  seq = [];
  let board = solvedBoard();
  let blank = BLANK;
  let prevFrom = -1;
  for (let k = 0; k < N_MOVES; k++) {
    const options = neighbours(blank).filter((n) => n !== prevFrom);
    const from = options[(rand() * options.length) | 0];
    seq.push({ from, to: blank });
    board = slide(board, from, blank);
    prevFrom = blank;
    blank = from;
  }
  states = [solvedBoard()];
  for (let k = 0; k < N_MOVES; k++) states.push(slide(states[k], seq[k].from, seq[k].to));
  solveStates = [states[N_MOVES]];
  for (let k = 0; k < N_MOVES; k++) {
    const move = seq[N_MOVES - 1 - k];
    solveStates.push(slide(solveStates[k], move.to, move.from));
  }
}

function drawCover(context, img, w, h) {
  const scale = Math.max(w / img.width, h / img.height);
  const dw = img.width * scale;
  const dh = img.height * scale;
  context.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
}

function build() {
  width = Math.max(2, canvas.clientWidth);
  cell = width / GRID;
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(width * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  picture = document.createElement('canvas');
  picture.width = canvas.width;
  picture.height = canvas.height;
  drawCover(picture.getContext('2d'), img, width, width);
  choreograph();
}

const ease = (f) => f * f * (3 - 2 * f);

function cellPos(cellIndex) {
  return {
    x: (cellIndex % GRID) * cell,
    y: Math.floor(cellIndex / GRID) * cell,
  };
}

function drawTile(board, fromCell, toCell, f) {
  ctx.fillStyle = '#1d1712';
  for (const c of [fromCell, toCell]) {
    if (c < 0) continue;
    const p = cellPos(c);
    ctx.beginPath();
    ctx.roundRect(p.x + 1, p.y + 1, cell - 2, cell - 2, 9);
    ctx.fill();
  }
  const src = fromCell >= 0 ? fromCell : toCell;
  const a = cellPos(fromCell >= 0 ? fromCell : toCell);
  const b = cellPos(fromCell >= 0 ? toCell : toCell);
  const x = fromCell >= 0 ? a.x + (b.x - a.x) * f : a.x;
  const y = fromCell >= 0 ? a.y + (b.y - a.y) * f : a.y;
  const tile = board[src];
  const tr = Math.floor(tile / GRID);
  const tc = tile % GRID;
  const inset = GAP / 2;
  const size = cell - GAP;
  const grow = fromCell >= 0 ? (LIFT - 1) * f : 0;
  const w = size * (1 + grow);
  const sx = (tc * width) / GRID + inset;
  const sy = (tr * width) / GRID + inset;

  ctx.save();
  if (grow > 0) {
    ctx.shadowColor = 'rgba(20, 12, 4, 0.4)';
    ctx.shadowBlur = 14 * f;
    ctx.shadowOffsetY = 7 * f;
  }
  ctx.beginPath();
  ctx.roundRect(x - grow * size * 0.5 + inset, y - grow * size * 0.5 + inset, w, w, 9);
  ctx.clip();
  ctx.drawImage(picture, sx, sy, (width / GRID) - GAP, (width / GRID) - GAP, x - grow * size * 0.5 + inset, y - grow * size * 0.5 + inset, w, w);
  ctx.restore();
  ctx.strokeStyle = 'rgba(255, 243, 220, 0.1)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x - grow * size * 0.5 + inset + 0.5, y - grow * size * 0.5 + inset + 0.5, w - 1, w - 1, 9);
  ctx.stroke();
}

function drawBoard(board, flight) {
  ctx.fillStyle = '#241d15';
  ctx.fillRect(0, 0, width, width);
  for (let c = 0; c < board.length; c++) {
    if (board[c] === BLANK) continue;
    if (flight && c === flight.from) continue;
    drawTile(board, -1, c, 0);
  }
  if (flight) drawTile(board, flight.from, flight.to, flight.f);
}

function render(nowMs) {
  const t = ((nowMs / 1000) % LOOP + LOOP) % LOOP;
  const scrambleEnd = HOLD_START + N_MOVES * MOVE;
  const solveStart = scrambleEnd + HOLD_SCRAMBLED;
  const solveEnd = solveStart + N_MOVES * MOVE;

  if (t < HOLD_START) {
    drawBoard(states[0], null);
    setHud(0, 'rest');
    return;
  }
  if (t < scrambleEnd) {
    const k = Math.min(N_MOVES - 1, Math.floor((t - HOLD_START) / MOVE));
    const f = Math.min(1, ((t - HOLD_START) - k * MOVE) / MOVE);
    drawBoard(states[k], { from: seq[k].from, to: seq[k].to, f: ease(f) });
    setHud(k + 1, 'shuffling');
    return;
  }
  if (t < solveStart) {
    drawBoard(states[N_MOVES], null);
    setHud(N_MOVES, 'scrambled');
    return;
  }
  if (t < solveEnd) {
    const k = Math.min(N_MOVES - 1, Math.floor((t - solveStart) / MOVE));
    const f = Math.min(1, ((t - solveStart) - k * MOVE) / MOVE);
    const move = seq[N_MOVES - 1 - k];
    drawBoard(solveStates[k], { from: move.to, to: move.from, f: ease(f) });
    setHud(N_MOVES - k, 'solving');
    return;
  }
  drawBoard(states[0], null);
  setHud(0, 'solved');
}

function setHud(moves, phase) {
  const m = Math.round(moves);
  if (m !== lastMoves) {
    lastMoves = m;
    movesOut.textContent = String(m).padStart(2, '0');
  }
  if (phase !== lastPhase) {
    lastPhase = phase;
    phaseOut.textContent = phase;
  }
}

const img = new Image();
img.onload = () => {
  build();
  render(performance.now());
  const loop = (now) => {
    render(now);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
};
img.src = IMAGE;

let resizeTimer = 0;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    if (img.complete && img.naturalWidth) build();
  }, 220);
});
