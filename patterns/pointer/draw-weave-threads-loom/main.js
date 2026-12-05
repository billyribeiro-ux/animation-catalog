/**
 * Loom weaving. The cloth is a cell grid laid over the warp: sweeping the pointer carries the
 * shuttle across a weft row, and the thread fills in from the selvedge up to the shuttle, each
 * cell crossing over or under the warp following a 2/2 twill. Bare warp shows where nothing is
 * woven yet, and a bobbin rides the pointer while it is over the loom.
 */

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 56; // warp threads across the loom
const ROWS = 34; // weft rows the cloth can grow
const OVER_RUN = 2; // threads the weft floats over
const UNDER_RUN = 2; // threads it then passes under
const WEFT_COLORS = ['#b3552e', '#31456e', '#c98a3b', '#7d3b52']; // one per row, cycling
const WARP_A = '#eadfc4'; // warp shade, alternating threads
const WARP_B = '#ddcba4';
// ---------------------------------------------------------------------------------------------

const loom = document.querySelector('[data-loom]');
const canvas = loom.querySelector('canvas');
const ctx = canvas.getContext('2d');
const rowsOut = document.querySelector('[data-rows]');

const rowProgress = new Int16Array(ROWS).fill(-1); // rightmost woven column per row
const touchedRows = new Set();
const pointer = { x: 0, y: 0, lastX: 0, lastY: 0, inside: false };
const shuttle = { x: 0, y: 0 };
let W = 1;
let H = 1;
let cw = 1;
let ch = 1;

function layout() {
  W = Math.max(1, loom.clientWidth);
  H = Math.max(1, loom.clientHeight);
  canvas.width = W;
  canvas.height = H;
  cw = W / COLS;
  ch = H / ROWS;
}
layout();

const passesOver = (col, row) => ((col + row) % (OVER_RUN + UNDER_RUN)) < OVER_RUN;

function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.round(((n >> 16) & 255) * f);
  const g = Math.round(((n >> 8) & 255) * f);
  const b = Math.round((n & 255) * f);
  return `rgb(${r}, ${g}, ${b})`;
}
const weftShadow = WEFT_COLORS.map((c) => shade(c, 0.52));

function weaveTo(row, col) {
  if (row < 0 || row >= ROWS) return;
  const limit = Math.min(COLS - 1, Math.max(rowProgress[row], col));
  if (limit <= rowProgress[row]) return;
  rowProgress[row] = limit;
  touchedRows.add(row);
}

function weaveStroke(x, y, px, py) {
  const dist = Math.hypot(x - px, y - py);
  const steps = Math.max(1, Math.ceil(dist / Math.max(2, cw * 0.5)));
  for (let s = 0; s <= steps; s++) {
    const sx = px + ((x - px) * s) / steps;
    const sy = py + ((y - py) * s) / steps;
    weaveTo(Math.floor(sy / ch), Math.floor(sx / cw));
  }
}

function render() {
  ctx.clearRect(0, 0, W, H);
  for (let col = 0; col < COLS; col++) {
    ctx.fillStyle = col % 2 ? WARP_B : WARP_A;
    ctx.fillRect(col * cw, 0, cw + 0.6, H);
    ctx.fillStyle = 'rgba(96, 62, 28, 0.14)';
    ctx.fillRect(col * cw + cw - 0.5, 0, 1, H);
  }
  for (let row = 0; row < ROWS; row++) {
    const progress = rowProgress[row];
    if (progress < 0) continue;
    const bright = WEFT_COLORS[row % WEFT_COLORS.length];
    const dim = weftShadow[row % WEFT_COLORS.length];
    const y = row * ch + ch * 0.16;
    const h = ch * 0.68;
    for (let col = 0; col <= progress; col++) {
      const x = col * cw;
      if (passesOver(col, row)) {
        ctx.fillStyle = bright;
        ctx.fillRect(x, y, cw + 0.6, h);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
        ctx.fillRect(x, y, cw + 0.6, Math.max(1, ch * 0.12));
      } else {
        ctx.fillStyle = dim;
        ctx.fillRect(x + cw * 0.2, y + ch * 0.06, cw * 0.6, h * 0.88);
      }
    }
  }
  if (pointer.inside) {
    ctx.strokeStyle = 'rgba(44, 35, 24, 0.45)';
    ctx.lineWidth = Math.max(1.5, ch * 0.12);
    ctx.beginPath();
    ctx.moveTo(0, shuttle.y);
    ctx.lineTo(shuttle.x, shuttle.y);
    ctx.stroke();
    ctx.fillStyle = '#2c2318';
    ctx.beginPath();
    ctx.roundRect(shuttle.x - 13, shuttle.y - 5, 26, 10, 5);
    ctx.fill();
    ctx.fillStyle = '#c98a3b';
    ctx.beginPath();
    ctx.roundRect(shuttle.x - 7, shuttle.y - 3, 14, 6, 3);
    ctx.fill();
  }
}

function frame() {
  if (pointer.inside) {
    shuttle.x += (pointer.x - shuttle.x) * 0.22;
    shuttle.y += (pointer.y - shuttle.y) * 0.22;
  }
  render();
  requestAnimationFrame(frame);
}

loom.addEventListener('pointermove', (e) => {
  const rect = canvas.getBoundingClientRect();
  pointer.x = ((e.clientX - rect.left) * W) / rect.width;
  pointer.y = ((e.clientY - rect.top) * H) / rect.height;
  if (!pointer.inside) {
    pointer.inside = true;
    shuttle.x = pointer.x;
    shuttle.y = pointer.y;
  } else {
    weaveStroke(pointer.x, pointer.y, pointer.lastX, pointer.lastY);
  }
  pointer.lastX = pointer.x;
  pointer.lastY = pointer.y;
  rowsOut.textContent = `${String(touchedRows.size).padStart(2, '0')} / ${ROWS} rows`;
});
loom.addEventListener('pointerleave', () => {
  pointer.inside = false;
});

window.addEventListener('resize', layout);
requestAnimationFrame(frame);
