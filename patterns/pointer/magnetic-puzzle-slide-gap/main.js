/**
 * Living sliding puzzle. One cell is always the gap; when the pointer rests on a cell
 * beside the gap, that tile slides in, the gap moves under the cursor and the picture
 * keeps reshuffling. The tile under the pointer leans forward as a magnetic hint.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 5;
const ROWS = 4;
const SLIDE = 0.42; // seconds for one tile to cross into the gap
const EASE = 'power3.out';
const CELL_ASPECT = 0.78; // cell height / width, matching the picture slice
const LEAN = 1.05; // scale of the tile leaning toward the pointer
// ---------------------------------------------------------------------------------------------

const board = document.querySelector('[data-board]');
const PICTURE = '/assets/abstract-07.jpg';

const N = COLS * ROWS;
const cells = []; // tile index per cell, -1 marks the gap
const tiles = [];
let gap = N - 1;
let nudgeTile = null;

let cellW = 1;
let cellH = 1;
let boardW = 1;
let boardH = 1;

for (let t = 0; t < N - 1; t++) {
  const el = document.createElement('div');
  el.className = 'tile';
  board.appendChild(el);
  tiles.push({ el, cell: t, home: t });
  cells.push(t);
}
cells.push(-1);

const xOf = (cell) => (cell % COLS) * cellW;
const yOf = (cell) => Math.floor(cell / COLS) * cellH;

function paint() {
  for (const tile of tiles) {
    const col = tile.home % COLS;
    const row = Math.floor(tile.home / COLS);
    tile.el.style.backgroundImage = `url(${PICTURE})`;
    tile.el.style.backgroundSize = `${boardW}px ${boardH}px`;
    tile.el.style.backgroundPosition = `${-col * cellW}px ${-row * cellH}px`;
  }
}

function place(tile, x, y) {
  tile.el.style.transform = `translate3d(${x}px, ${y}px, 0)`;
}

function slideTile(cell, instant = false) {
  const t = cells[cell];
  if (t < 0 || cell === gap) return;
  cells[gap] = t;
  cells[cell] = -1;
  gap = cell;
  const tile = tiles[t];
  tile.cell = cell;
  const x = xOf(cell);
  const y = yOf(cell);
  if (instant) {
    place(tile, x, y);
    return;
  }
  tile.el.classList.add('lift');
  if (tile === nudgeTile) nudgeTile = null;
  gsap.to(tile.el, {
    x,
    y,
    scale: 1,
    duration: SLIDE,
    ease: EASE,
    overwrite: 'auto',
    onComplete() {
      tile.el.classList.remove('lift');
    },
  });
}

// Scramble with legal moves from the solved state so the board stays solvable.
function shuffle(moves) {
  let avoid = -1;
  for (let m = 0; m < moves; m++) {
    const col = gap % COLS;
    const row = Math.floor(gap / COLS);
    const options = [];
    if (col > 0) options.push(gap - 1);
    if (col < COLS - 1) options.push(gap + 1);
    if (row > 0) options.push(gap - COLS);
    if (row < ROWS - 1) options.push(gap + COLS);
    const picks = options.filter((c) => c !== avoid);
    const cell = picks[Math.floor(Math.random() * picks.length)];
    avoid = gap;
    slideTile(cell, true);
  }
}

function measure() {
  boardW = board.clientWidth;
  cellW = boardW / COLS;
  cellH = cellW * CELL_ASPECT;
  boardH = cellH * ROWS;
  board.style.height = `${boardH}px`;
  for (const tile of tiles) {
    tile.el.style.width = `${cellW}px`;
    tile.el.style.height = `${cellH}px`;
  }
  paint();
  for (const tile of tiles) {
    gsap.set(tile.el, { x: xOf(tile.cell), y: yOf(tile.cell), scale: 1 });
  }
}

let lastChase = 0;
board.addEventListener('pointermove', (event) => {
  const rect = board.getBoundingClientRect();
  const col = Math.floor(((event.clientX - rect.left) / rect.width) * COLS);
  const row = Math.floor(((event.clientY - rect.top) / rect.height) * ROWS);
  if (col < 0 || col >= COLS || row < 0 || row >= ROWS) return;
  const cell = row * COLS + col;
  const sameRow = Math.floor(cell / COLS) === Math.floor(gap / COLS);
  const adjacent = (sameRow && Math.abs(cell - gap) === 1) || Math.abs(cell - gap) === COLS;
  if (adjacent) {
    slideTile(cell);
  } else if (cell !== gap) {
    // The gap chases the cursor: one tile per beat slides toward the pointer's cell.
    const now = performance.now();
    if (now - lastChase > 110) {
      lastChase = now;
      const dCol = col - (gap % COLS);
      const dRow = row - Math.floor(gap / COLS);
      const colStep = dCol === 0 ? -1 : dCol > 0 ? gap + 1 : gap - 1;
      const rowStep = dRow === 0 ? -1 : dRow > 0 ? gap + COLS : gap - COLS;
      const pick = Math.abs(dCol) >= Math.abs(dRow) ? (colStep !== -1 ? colStep : rowStep) : rowStep !== -1 ? rowStep : colStep;
      slideTile(pick);
    }
  }

  const under = cells[cell] >= 0 ? tiles[cells[cell]] : null;
  if (under !== nudgeTile) {
    if (nudgeTile) gsap.to(nudgeTile.el, { scale: 1, duration: 0.3, overwrite: 'auto' });
    nudgeTile = under;
    if (under) {
      gsap.to(under.el, { scale: LEAN, duration: 0.3, ease: 'power2.out', overwrite: 'auto' });
    }
  }
});

board.addEventListener('pointerleave', () => {
  if (nudgeTile) {
    gsap.to(nudgeTile.el, { scale: 1, duration: 0.3, overwrite: 'auto' });
    nudgeTile = null;
  }
});

measure();
shuffle(70);
window.addEventListener('resize', measure);
