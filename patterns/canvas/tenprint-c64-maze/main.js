/**
 * 10 PRINT CHR$(205.5+RND(1)); : GOTO 10 — as an endless scrolling maze.
 *
 * A ring buffer holds the visible character rows (one bit per cell: forward or backslash
 * diagonal). The screen scrolls up at a constant rate; every time a full cell height has
 * passed, a freshly randomised row is appended at the bottom and the oldest row is released.
 * Each frame redraws the visible grid from the buffer in one batched path — an under-stroke
 * for phosphor glow and a crisp core stroke on top, plus a blinking block cursor at the next
 * print position.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CELL = 24; // lattice cell size, px
const SCROLL_SPEED = 30; // px/s the maze scrolls up
const LINE_RATIO = 0.18; // stroke width as a share of the cell
const GLOW_RATIO = 0.38; // under-stroke width as a share of the cell
const BLINK = 0.55; // seconds the cursor stays on, then off
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1;
let H = 1;
let cols = 2;
let vrows = 2;
let rowsBuf = new Uint8Array(1);
let writeIdx = 0;
let scroll = 0;
let last = performance.now() / 1000;

let seed = 0x1cee;
const rng = () => {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
};

function randomRow() {
  for (let c = 0; c < cols; c++) rowsBuf[writeIdx * cols + c] = rng() < 0.5 ? 0 : 1;
  writeIdx = (writeIdx + 1) % vrows;
}

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  cols = Math.ceil(W / CELL) + 1;
  vrows = Math.ceil(H / CELL) + 2;
  rowsBuf = new Uint8Array(cols * vrows);
  writeIdx = 0;
  scroll = 0;
  seed = 0x1cee;
  for (let r = 0; r < vrows; r++) randomRow();
}

function frame() {
  const now = performance.now() / 1000;
  let dt = now - last;
  last = now;
  if (dt > 0.12) dt = 0.12;
  scroll += SCROLL_SPEED * dt;
  let guard = 12;
  while (scroll >= CELL && guard-- > 0) {
    scroll -= CELL;
    randomRow();
  }

  ctx.fillStyle = '#332c86';
  ctx.fillRect(0, 0, W, H);

  // One batched path for every visible stroke; drawn twice: wide glow, crisp core.
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let r = 0; r < vrows; r++) {
    const y = r * CELL - scroll;
    if (y < -CELL || y > H) continue;
    const base = ((writeIdx + r) % vrows) * cols;
    for (let c = 0; c < cols; c++) {
      const x = c * CELL;
      if (rowsBuf[base + c]) {
        ctx.moveTo(x, y + CELL);
        ctx.lineTo(x + CELL, y);
      } else {
        ctx.moveTo(x, y);
        ctx.lineTo(x + CELL, y + CELL);
      }
    }
  }
  ctx.strokeStyle = 'rgba(142, 133, 255, 0.22)';
  ctx.lineWidth = CELL * GLOW_RATIO;
  ctx.stroke();
  ctx.strokeStyle = '#8e85ff';
  ctx.lineWidth = CELL * LINE_RATIO;
  ctx.stroke();

  // Blinking block cursor at the next print position.
  if (now % (BLINK * 2) < BLINK) {
    ctx.fillStyle = 'rgba(185, 178, 255, 0.9)';
    ctx.fillRect(4, H - CELL * 0.68, CELL * 0.56, CELL * 0.56);
  }

  requestAnimationFrame(frame);
}

layout();
requestAnimationFrame(frame);
window.addEventListener('resize', layout);
