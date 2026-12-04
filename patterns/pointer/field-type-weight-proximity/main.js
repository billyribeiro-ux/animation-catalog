/**
 * Variable-font proximity field: a board of glyphs set in Mona Sans. Weight and width
 * swell toward the cursor and fall off with distance, eased per cell so the type keeps
 * breathing after the pointer stops. Values are quantised so only cells that actually
 * change re-shape each frame.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CELL_W = 66; // px reserved for one glyph horizontally
const CELL_H = 76; // px reserved for one glyph vertically
const RADIUS = 300; // px of reach around the pointer
const SPEED = 9; // how fast cells chase the pointer
const W_MIN = 240; // resting font weight
const W_MAX = 900; // weight at the pointer
const S_MIN = 78; // resting font stretch, %
const S_MAX = 124; // stretch at the pointer, %
const GLYPHS = 'AaBbCcDdEeFfGgHhIiJjKkLlMmNnOoPpQqRrSsTtUuVvWwXxYyZz0123456789&?#';
const DIM = [132, 124, 112]; // resting glyph colour
const LIT = [242, 236, 221]; // lit glyph colour
const HOT = [255, 176, 84]; // the very closest glyphs
// ---------------------------------------------------------------------------------------------

const board = document.querySelector('[data-board]');
const readout = document.querySelector('[data-readout]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let cells = [];
let pointerX = window.innerWidth / 2;
let pointerY = window.innerHeight / 2;

function build() {
  board.innerHTML = '';
  cells = [];
  const cols = Math.max(4, Math.floor(board.clientWidth / CELL_W));
  const rows = Math.max(3, Math.ceil(board.clientHeight / CELL_H));
  board.style.gridTemplateColumns = `repeat(${cols}, 1fr)`;
  const frag = document.createDocumentFragment();
  const total = cols * rows;
  for (let i = 0; i < total; i++) {
    const cell = document.createElement('span');
    cell.className = 'cell';
    cell.textContent = GLYPHS[i % GLYPHS.length];
    frag.appendChild(cell);
  }
  board.appendChild(frag);
  const list = [];
  for (const el of board.children) {
    const box = el.getBoundingClientRect();
    list.push({ el, cx: box.left + box.width / 2, cy: box.top + box.height / 2, t: 0, w: 0, s: 0, c: -1 });
  }
  cells = list;
}

window.addEventListener('pointermove', (event) => {
  pointerX = event.clientX;
  pointerY = event.clientY;
});
window.addEventListener('resize', build);

let last = performance.now();
let lastText = '';
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const k = 1 - Math.exp(-SPEED * dt);
  let peak = 0;
  for (const cell of cells) {
    const d = Math.hypot(pointerX - cell.cx, pointerY - cell.cy);
    const raw = d < RADIUS ? 1 - d / RADIUS : 0;
    const target = raw * raw * (3 - 2 * raw);
    cell.t += (target - cell.t) * k;
    const t = cell.t;
    if (t > peak) peak = t;
    const wq = Math.round((W_MIN + (W_MAX - W_MIN) * t) / 20) * 20;
    const sq = Math.round((S_MIN + (S_MAX - S_MIN) * t) / 2) * 2;
    if (wq !== cell.w) {
      cell.el.style.fontWeight = String(wq);
      cell.w = wq;
    }
    if (sq !== cell.s) {
      cell.el.style.fontStretch = `${sq}%`;
      cell.s = sq;
    }
    const cq = Math.round(t * 20);
    if (cq !== cell.c) {
      const hot = Math.max(0, t - 0.72) / 0.28;
      const r0 = Math.round(DIM[0] + (LIT[0] - DIM[0]) * t);
      const g0 = Math.round(DIM[1] + (LIT[1] - DIM[1]) * t);
      const b0 = Math.round(DIM[2] + (LIT[2] - DIM[2]) * t);
      const r = Math.round(r0 + (HOT[0] - r0) * hot);
      const g = Math.round(g0 + (HOT[1] - g0) * hot);
      const b = Math.round(b0 + (HOT[2] - b0) * hot);
      cell.el.style.color = `rgb(${r}, ${g}, ${b})`;
      cell.c = cq;
    }
  }
  const text = `peak wght ${Math.round(W_MIN + (W_MAX - W_MIN) * peak)} · wdth ${Math.round(
    S_MIN + (S_MAX - S_MIN) * peak,
  )}%`;
  if (text !== lastText) {
    readout.textContent = text;
    lastText = text;
  }
  requestAnimationFrame(frame);
}

build();
if (!reduced) requestAnimationFrame(frame);
