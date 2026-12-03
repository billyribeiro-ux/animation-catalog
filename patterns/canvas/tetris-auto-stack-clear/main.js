/**
 * Autonomous Tetris stacker with heuristic placement, line-clear flash, and eased collapse.
 */

// --- Tunables ---------------------------------------------------------------------------------
const DROP_ROWS_PER_SEC = 14.5; // descent speed of active tetromino in rows/sec
const CLEAR_FLASH_SEC = 0.58; // seconds a full line flashes before collapsing
const COLLAPSE_SEC = 0.34; // seconds remaining blocks take to ease down
const WARMUP_PIECES = 16; // pieces placed before the opening frame
const COLS = 10;
const ROWS = 20;
// ---------------------------------------------------------------------------------------------

const SHAPES = [
  { color: '#38bdf8', cells: [[0, 1], [1, 1], [2, 1], [3, 1]] }, // I
  { color: '#fbbf24', cells: [[0, 0], [1, 0], [0, 1], [1, 1]] }, // O
  { color: '#c084fc', cells: [[1, 0], [0, 1], [1, 1], [2, 1]] }, // T
  { color: '#4ade80', cells: [[1, 0], [2, 0], [0, 1], [1, 1]] }, // S
  { color: '#fb7185', cells: [[0, 0], [1, 0], [1, 1], [2, 1]] }, // Z
  { color: '#60a5fa', cells: [[0, 0], [0, 1], [1, 1], [2, 1]] }, // J
  { color: '#fb923c', cells: [[2, 0], [0, 1], [1, 1], [2, 1]] }, // L
];

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const linesEl = document.querySelector('[data-lines]');
const piecesEl = document.querySelector('[data-pieces]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const STEP = 1 / 60;

let seed = 9103;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

let width = 1280;
let height = 720;
let scale = 1;
const well = { x: 560, y: 48, w: 300, h: 600, cell: 30 };

let grid = [];
let bag = [];
let nextIdx = 0;
let active = null; // { shapeIdx, cells, x, targetX, y, dropY, color }
let clearing = null; // { rows: number[], timer: number, phase: 'flash'|'collapse', dropMap: number[] }
let lockFlashes = [];
let sparks = [];
let linesCleared = 0;
let piecesPlaced = 0;

function rotateCells(cells, times) {
  let out = cells.map(([x, y]) => [x, y]);
  for (let t = 0; t < times; t++) {
    out = out.map(([x, y]) => [-y, x]);
    const minX = Math.min(...out.map((c) => c[0]));
    const minY = Math.min(...out.map((c) => c[1]));
    out = out.map(([x, y]) => [x - minX, y - minY]);
  }
  return out;
}

function nextBagPiece() {
  if (!bag.length) {
    bag = [0, 1, 2, 3, 4, 5, 6];
    for (let i = bag.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [bag[i], bag[j]] = [bag[j], bag[i]];
    }
  }
  return bag.pop();
}

function collides(cells, gx, gy, board) {
  for (let i = 0; i < cells.length; i++) {
    const x = gx + cells[i][0];
    const y = gy + cells[i][1];
    if (x < 0 || x >= COLS || y >= ROWS) return true;
    if (y >= 0 && board[y][x]) return true;
  }
  return false;
}

function landingY(cells, gx, board) {
  let y = -2;
  while (!collides(cells, gx, y + 1, board)) y++;
  return y;
}

function evaluateBoard(board) {
  let complete = 0;
  for (let r = 0; r < ROWS; r++) {
    if (board[r].every(Boolean)) complete++;
  }
  const heights = new Array(COLS).fill(0);
  let holes = 0;
  for (let c = 0; c < COLS; c++) {
    let seen = false;
    for (let r = 0; r < ROWS; r++) {
      if (board[r][c]) {
        if (!seen) {
          heights[c] = ROWS - r;
          seen = true;
        }
      } else if (seen) {
        holes++;
      }
    }
  }
  let aggHeight = 0;
  let bumpiness = 0;
  for (let c = 0; c < COLS; c++) {
    aggHeight += heights[c];
    if (c > 0) bumpiness += Math.abs(heights[c] - heights[c - 1]);
  }
  return complete * 2.2 - aggHeight * 0.52 - holes * 1.15 - bumpiness * 0.24;
}

function pickBestMove(shapeIdx) {
  const base = SHAPES[shapeIdx].cells;
  let best = null;
  let bestScore = -Infinity;
  for (let rot = 0; rot < 4; rot++) {
    const cells = rotateCells(base, rot);
    const maxX = Math.max(...cells.map((c) => c[0]));
    for (let gx = 0; gx <= COLS - 1 - maxX; gx++) {
      const ly = landingY(cells, gx, grid);
      if (ly < 0) continue;
      const copy = grid.map((row) => row.slice());
      for (let i = 0; i < cells.length; i++) {
        const y = ly + cells[i][1];
        if (y >= 0) copy[y][gx + cells[i][0]] = '#fff';
      }
      const score = evaluateBoard(copy);
      if (score > bestScore) {
        bestScore = score;
        best = { cells, x: gx, dropY: ly };
      }
    }
  }
  return best;
}

function resetBoard() {
  grid = Array.from({ length: ROWS }, () => Array(COLS).fill(null));
  bag = [];
  nextIdx = nextBagPiece();
  clearing = null;
  active = null;
  lockFlashes = [];
  sparks = [];
}

function spawnPiece(instant = false) {
  const shapeIdx = nextIdx;
  nextIdx = nextBagPiece();
  const move = pickBestMove(shapeIdx);
  if (!move) {
    resetBoard();
    return spawnPiece(instant);
  }
  const startX = Math.max(0, Math.min(COLS - 4, 3));
  active = {
    shapeIdx,
    cells: move.cells,
    x: instant ? move.x : startX,
    targetX: move.x,
    y: instant ? move.dropY : -1.5,
    dropY: move.dropY,
    color: SHAPES[shapeIdx].color,
  };
  if (instant) lockActive(true);
}

function lockActive(silent = false) {
  for (let i = 0; i < active.cells.length; i++) {
    const x = active.targetX + active.cells[i][0];
    const y = active.dropY + active.cells[i][1];
    if (y >= 0 && y < ROWS) {
      grid[y][x] = active.color;
      if (!silent) lockFlashes.push({ x, y, life: 1 });
    }
  }
  piecesPlaced++;
  active = null;

  const fullRows = [];
  for (let r = 0; r < ROWS; r++) {
    if (grid[r].every(Boolean)) fullRows.push(r);
  }
  if (fullRows.length > 0) {
    if (silent) {
      for (const r of fullRows) {
        grid.splice(r, 1);
        grid.unshift(Array(COLS).fill(null));
      }
      linesCleared += fullRows.length;
    } else {
      const dropMap = new Array(ROWS).fill(0);
      for (let r = ROWS - 1; r >= 0; r--) {
        let below = 0;
        for (const fr of fullRows) if (fr > r) below++;
        dropMap[r] = below;
      }
      clearing = { rows: fullRows, timer: 0, phase: 'flash', dropMap };
      for (const fr of fullRows) {
        for (let c = 0; c < COLS; c++) {
          for (let k = 0; k < 2; k++) {
            sparks.push({
              x: well.x + (c + 0.5) * well.cell,
              y: well.y + (fr + 0.5) * well.cell,
              vx: (rand() - 0.5) * 280 * scale,
              vy: (rand() - 0.8) * 190 * scale,
              size: (3 + rand() * 4) * scale,
              color: grid[fr][c] || '#fff',
              life: 1,
            });
          }
        }
      }
    }
  }
}

function step(dt) {
  for (let i = lockFlashes.length - 1; i >= 0; i--) {
    lockFlashes[i].life -= dt * 3.2;
    if (lockFlashes[i].life <= 0) lockFlashes.splice(i, 1);
  }
  for (let i = sparks.length - 1; i >= 0; i--) {
    const s = sparks[i];
    s.vy += 420 * scale * dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.life -= dt * 1.4;
    if (s.life <= 0) sparks.splice(i, 1);
  }

  if (clearing) {
    clearing.timer += dt;
    if (clearing.phase === 'flash' && clearing.timer >= CLEAR_FLASH_SEC) {
      clearing.phase = 'collapse';
      clearing.timer = 0;
    } else if (clearing.phase === 'collapse' && clearing.timer >= COLLAPSE_SEC) {
      const fullSet = new Set(clearing.rows);
      const kept = grid.filter((_, idx) => !fullSet.has(idx));
      while (kept.length < ROWS) kept.unshift(Array(COLS).fill(null));
      grid = kept;
      linesCleared += clearing.rows.length;
      clearing = null;
      spawnPiece(false);
    }
    return;
  }

  if (!active) spawnPiece(false);

  // Slide horizontally toward target column while descending.
  const dx = active.targetX - active.x;
  const slide = Math.sign(dx) * Math.min(Math.abs(dx), dt * 24);
  active.x += slide;
  active.y += DROP_ROWS_PER_SEC * dt;

  if (active.y >= active.dropY) {
    active.x = active.targetX;
    active.y = active.dropY;
    lockActive(false);
    if (!clearing) spawnPiece(false);
  }
}

function drawBlock(px, py, size, color, alpha = 1) {
  ctx.save();
  ctx.globalAlpha = alpha;
  const pad = Math.max(1.5, size * 0.06);
  const w = size - pad * 2;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(px + pad, py + pad, w, w, Math.max(3, size * 0.14));
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.32)';
  ctx.fillRect(px + pad + 2, py + pad + 1.5, w - 4, Math.max(2, size * 0.12));
  ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
  ctx.fillRect(px + pad + 2, py + size - pad - Math.max(2, size * 0.11), w - 4, Math.max(2, size * 0.1));
  ctx.restore();
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  scale = Math.max(0.65, Math.min(1.25, Math.min(width / 1280, height / 720)));

  const marginY = Math.round(42 * scale);
  well.cell = Math.floor((height - marginY * 2) / ROWS);
  well.w = well.cell * COLS;
  well.h = well.cell * ROWS;
  well.x = Math.round(width * 0.54 - well.w * 0.35);
  well.y = Math.round((height - well.h) * 0.5);
}

function draw() {
  ctx.fillStyle = '#0d101c';
  ctx.fillRect(0, 0, width, height);

  const c = well.cell;

  // Well container & inner grid.
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(well.x - 10, well.y - 10, well.w + 20, well.h + 20, 14 * scale);
  ctx.fillStyle = '#13182a';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.045)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x <= COLS; x++) {
    ctx.moveTo(well.x + x * c, well.y);
    ctx.lineTo(well.x + x * c, well.y + well.h);
  }
  for (let y = 0; y <= ROWS; y++) {
    ctx.moveTo(well.x, well.y + y * c);
    ctx.lineTo(well.x + well.w, well.y + y * c);
  }
  ctx.stroke();

  // Clip well interior.
  ctx.save();
  ctx.beginPath();
  ctx.rect(well.x, well.y, well.w, well.h);
  ctx.clip();

  const fullSet = clearing ? new Set(clearing.rows) : null;
  const collapseEase =
    clearing && clearing.phase === 'collapse'
      ? 1 - Math.pow(1 - Math.min(1, clearing.timer / COLLAPSE_SEC), 3)
      : 0;

  // Settled stack.
  for (let r = 0; r < ROWS; r++) {
    const isClearingRow = fullSet && fullSet.has(r);
    const yOffset = clearing && clearing.phase === 'collapse' ? clearing.dropMap[r] * collapseEase : 0;
    for (let col = 0; col < COLS; col++) {
      const color = grid[r][col];
      if (!color) continue;
      if (isClearingRow) {
        if (clearing.phase === 'flash') {
          const pulse = 0.55 + 0.45 * Math.cos((clearing.timer / CLEAR_FLASH_SEC) * Math.PI * 3);
          drawBlock(well.x + col * c, well.y + r * c, c, '#fff7dc', 0.95);
          ctx.fillStyle = `rgba(251, 191, 36, ${pulse * 0.45})`;
          ctx.fillRect(well.x + col * c, well.y + r * c, c, c);
        }
      } else {
        drawBlock(well.x + col * c, well.y + (r + yOffset) * c, c, color, 1);
      }
    }
  }

  // Sweep highlight across flashing rows.
  if (clearing && clearing.phase === 'flash') {
    const t = clearing.timer / CLEAR_FLASH_SEC;
    for (const r of clearing.rows) {
      ctx.fillStyle = `rgba(255, 255, 255, ${(1 - t) * 0.55})`;
      ctx.fillRect(well.x, well.y + r * c, well.w, c);
    }
  }

  // Lock impact flashes.
  for (let i = 0; i < lockFlashes.length; i++) {
    const f = lockFlashes[i];
    ctx.fillStyle = `rgba(255, 255, 255, ${f.life * 0.45})`;
    ctx.fillRect(well.x + f.x * c + 2, well.y + f.y * c + 2, c - 4, c - 4);
  }

  // Ghost landing outline & active falling piece.
  if (active) {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < active.cells.length; i++) {
      const gx = well.x + (active.targetX + active.cells[i][0]) * c;
      const gy = well.y + (active.dropY + active.cells[i][1]) * c;
      ctx.beginPath();
      ctx.roundRect(gx + 3, gy + 3, c - 6, c - 6, 4);
      ctx.stroke();
    }
    for (let i = 0; i < active.cells.length; i++) {
      const px = well.x + (active.x + active.cells[i][0]) * c;
      const py = well.y + (active.y + active.cells[i][1]) * c;
      drawBlock(px, py, c, active.color, 1);
    }
  }

  ctx.restore();

  // Clear burst sparks.
  for (let i = 0; i < sparks.length; i++) {
    const s = sparks[i];
    ctx.save();
    ctx.globalAlpha = Math.max(0, s.life);
    ctx.fillStyle = s.color;
    ctx.fillRect(s.x - s.size * 0.5, s.y - s.size * 0.5, s.size, s.size);
    ctx.restore();
  }

  // Side "NEXT" preview card to the right of the well.
  const cardX = well.x + well.w + Math.round(28 * scale);
  const cardW = Math.round(142 * scale);
  const cardH = Math.round(142 * scale);
  if (cardX + cardW < width - 16) {
    ctx.beginPath();
    ctx.roundRect(cardX, well.y - 10, cardW, cardH, 12 * scale);
    ctx.fillStyle = '#13182a';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.font = `500 ${Math.round(11 * scale)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
    ctx.fillStyle = '#8490b0';
    ctx.textAlign = 'left';
    ctx.fillText('NEXT QUEUE', cardX + 16 * scale, well.y + 18 * scale);

    const preview = SHAPES[nextIdx];
    const pc = Math.round(22 * scale);
    const maxPx = Math.max(...preview.cells.map((p) => p[0])) + 1;
    const maxPy = Math.max(...preview.cells.map((p) => p[1])) + 1;
    const ox = cardX + (cardW - maxPx * pc) * 0.5;
    const oy = well.y + 34 * scale + (cardH - 54 * scale - maxPy * pc) * 0.5;
    for (let i = 0; i < preview.cells.length; i++) {
      drawBlock(ox + preview.cells[i][0] * pc, oy + preview.cells[i][1] * pc, pc, preview.color, 1);
    }
  }

  ctx.restore();

  linesEl.textContent = String(linesCleared).padStart(2, '0');
  piecesEl.textContent = String(piecesPlaced).padStart(2, '0');
}

resetBoard();
for (let i = 0; i < WARMUP_PIECES; i++) spawnPiece(true);
spawnPiece(false);

new ResizeObserver(layout).observe(hero);
layout();
// Advance a touch so active piece is already mid-well on frame 0.
for (let i = 0; i < 24; i++) step(STEP);
draw();

let lastTime = performance.now();
let accum = 0;

function frame(now) {
  const dt = Math.min(0.4, Math.max(0, (now - lastTime) / 1000));
  lastTime = now;
  accum += dt;
  while (accum >= STEP) {
    step(STEP);
    accum -= STEP;
  }
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
