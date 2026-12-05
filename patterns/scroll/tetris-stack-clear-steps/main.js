/**
 * The line engine. A scripted sequence of ten tetromino drops maps onto scroll progress:
 * each piece falls during its own window, three windows complete a row (white flash,
 * then the stack shifts down one row), and level, lines and score step with every clear.
 * The whole well is a pure function of scroll — scrubbing backwards rebuilds the stack.
 */

// --- Tunables ---------------------------------------------------------------------------------
const DROP_START = 0.03; // scroll progress of the first drop
const DROP_GAP = 0.093; // scroll fraction between consecutive drops
const DROP_TIME = 0.05; // scroll fraction a single fall takes
const FLASH_TIME = 0.022; // scroll fraction the clear flash holds
const SCORE_STEPS = [100, 400, 1000]; // cumulative score after each clear
const CELL = 30; // well cell in CSS px
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');
const levelOut = document.querySelector('[data-level]');
const linesOut = document.querySelector('[data-lines]');
const scoreOut = document.querySelector('[data-score]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const COLS = 10;
const ROWS = 16;

// Ten scripted pieces. `clear` names the row that completes when the piece lands.
const PIECES = [
  { cells: [[0, 15], [1, 15], [2, 15], [3, 15]], color: '#3ec9d6' },
  { cells: [[4, 15], [5, 15], [4, 14], [5, 14]], color: '#e8c33a' },
  { cells: [[6, 15], [7, 15], [8, 15], [9, 15]], color: '#3ec9d6', clear: 15 },
  { cells: [[0, 15], [1, 15], [0, 14], [1, 14]], color: '#e8c33a' },
  { cells: [[2, 15], [3, 15], [4, 15], [2, 14]], color: '#e08a2e' },
  { cells: [[5, 15], [6, 15], [7, 15], [7, 14]], color: '#4a6de0' },
  { cells: [[8, 12], [8, 13], [8, 14], [8, 15]], color: '#3ec9d6' },
  { cells: [[9, 12], [9, 13], [9, 14], [9, 15]], color: '#3ec9d6', clear: 15 },
  { cells: [[3, 14], [4, 14], [5, 14], [4, 13]], color: '#a05ad0' },
  { cells: [[6, 11], [6, 12], [6, 13], [6, 14]], color: '#3ec9d6', clear: 14 },
];

const startAt = (i) => DROP_START + i * DROP_GAP;

canvas.width = Math.round(COLS * CELL * DPR);
canvas.height = Math.round(ROWS * CELL * DPR);
canvas.style.width = `${COLS * CELL}px`;
canvas.style.height = `${ROWS * CELL}px`;
ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

function stackAt(p) {
  const cells = new Map();
  let flash = null;
  let dropping = null;
  for (let i = 0; i < PIECES.length; i++) {
    const pc = PIECES[i];
    const t0 = startAt(i);
    if (p < t0) break;
    const t1 = t0 + DROP_TIME;
    if (p < t1) {
      const t = (p - t0) / DROP_TIME;
      dropping = { cells: pc.cells, yo: -(1 - t * t) * 5.5, color: pc.color };
      break;
    }
    for (const [c, r] of pc.cells) cells.set(`${c},${r}`, pc.color);
    if (pc.clear !== undefined) {
      if (p < t1 + FLASH_TIME) {
        const rowCells = [];
        for (const [key, color] of cells) {
          const [c, r] = key.split(',').map(Number);
          if (r === pc.clear) rowCells.push([c, r]);
        }
        flash = { cells: rowCells, k: (t1 + FLASH_TIME - p) / FLASH_TIME };
      } else {
        for (const [key, color] of [...cells]) {
          const [c, r] = key.split(',').map(Number);
          if (r === pc.clear) {
            cells.delete(key);
          } else if (r < pc.clear) {
            cells.delete(key);
            cells.set(`${c},${r + 1}`, color);
          }
        }
      }
    }
  }
  return { cells, flash, dropping };
}

function draw(p) {
  ctx.clearRect(0, 0, COLS * CELL, ROWS * CELL);
  ctx.fillStyle = '#171126';
  ctx.fillRect(0, 0, COLS * CELL, ROWS * CELL);
  // faint grid
  ctx.fillStyle = 'rgba(196,160,255,0.06)';
  for (let c = 0; c < COLS; c++) {
    for (let r = 0; r < ROWS; r++) {
      ctx.fillRect(c * CELL + CELL / 2 - 1, r * CELL + CELL / 2 - 1, 2, 2);
    }
  }
  const { cells, flash, dropping } = stackAt(p);
  // ghost of the falling piece's target
  if (dropping) {
    ctx.fillStyle = 'rgba(236,230,247,0.07)';
    for (const [c, r] of dropping.cells) {
      ctx.fillRect(c * CELL + 2, r * CELL + 2, CELL - 4, CELL - 4);
    }
  }
  // landed cells
  for (const [key, color] of cells) {
    const [c, r] = key.split(',').map(Number);
    ctx.fillStyle = color;
    ctx.fillRect(c * CELL + 1.5, r * CELL + 1.5, CELL - 3, CELL - 3);
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(c * CELL + 1.5, r * CELL + 1.5, CELL - 3, 4);
  }
  // flash band on a completed row
  if (flash) {
    for (const [c, r] of flash.cells) {
      ctx.globalAlpha = Math.max(0, flash.k);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(c * CELL + 1, r * CELL + 1, CELL - 2, CELL - 2);
      ctx.globalAlpha = 1;
    }
  }
  // falling piece
  if (dropping) {
    for (const [c, r] of dropping.cells) {
      const y = r + dropping.yo;
      if (y < -1) continue;
      ctx.fillStyle = dropping.color;
      ctx.fillRect(c * CELL + 1.5, y * CELL + 1.5, CELL - 3, CELL - 3);
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fillRect(c * CELL + 1.5, y * CELL + 1.5, CELL - 3, 4);
    }
  }
  // HUD steps with the clears
  let lines = 0;
  for (let i = 0; i < PIECES.length; i++) {
    const pc = PIECES[i];
    if (pc.clear !== undefined && p >= startAt(i) + DROP_TIME + FLASH_TIME) lines++;
  }
  const score = lines === 0 ? 0 : SCORE_STEPS[lines - 1];
  levelOut.textContent = String(lines + 1).padStart(2, '0');
  linesOut.textContent = String(lines).padStart(2, '0');
  scoreOut.textContent = String(score).padStart(6, '0');
}

function progress() {
  const max = document.documentElement.scrollHeight - window.innerHeight;
  return max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
}

function render() {
  const p = progress();
  draw(p);
  readout.textContent = String(Math.round(p * 100)).padStart(3, '0');
  fill.style.transform = `scaleX(${p.toFixed(4)})`;
}

render();
window.addEventListener('scroll', render, { passive: true });
window.addEventListener('resize', render);
