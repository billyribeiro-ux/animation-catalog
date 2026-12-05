/**
 * Cafe wall illusion.
 *
 * Alternating light and dark bricks sit in rows offset by half a brick, separated by a thin
 * uniform grey mortar course. Even rows drift east, odd rows drift west, and a soft wobble
 * rides on top. The grey lines are pixel-straight, yet the local luminance of the brick edges
 * makes them read as wedges. Rust ticks outside the wall mark the true, horizontal course of
 * every grout line.
 */

// --- Tunables ---------------------------------------------------------------------------------
const ROWS = 11; // brick courses on the wall
const MORTAR = 4; // grout thickness in design px (scaled with the panel)
const DRIFT_SPEED = 8; // px/s each row slides along its direction
const WOBBLE = 2.5; // px of gentle side-to-side sway on top of the drift
const BRICK_W = 76; // brick width in design px
const VMORTAR = 3; // vertical grout between bricks
const BRICK_DARK = '#241d12';
const BRICK_LIGHT = '#f3ecd9';
const MORTAR_COLOR = '#9d937e';
const TICK = '#b1451c';
// ---------------------------------------------------------------------------------------------

const box = document.querySelector('.wallbox');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let width = 1;
let height = 1;
let scale = 1; // design px -> canvas px

function layout() {
  width = Math.max(1, box.clientWidth);
  height = Math.max(1, box.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  scale = Math.min(width / 760, height / 640);
}

function render(time) {
  const w = canvas.width;
  const h = canvas.height;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = MORTAR_COLOR;
  ctx.fillRect(0, 0, w, h);

  const brickW = BRICK_W * scale;
  const vm = Math.max(1, VMORTAR * scale);
  const m = Math.max(1, MORTAR * scale);
  const rowH = height / ROWS;

  for (let row = 0; row < ROWS; row++) {
    const y = row * rowH + m / 2;
    const bh = rowH - m;
    const dir = row % 2 === 0 ? 1 : -1;
    // half-brick stagger, then drift and wobble; wrap keeps the row seamless
    const base = (row % 2) * brickW * 0.5 + dir * time * DRIFT_SPEED * scale +
      Math.sin(time * 0.6 + row * 0.8) * WOBBLE * scale;
    const start = -((base % brickW) + brickW) % brickW - brickW;
    for (let x = start; x < width; x += brickW) {
      const identity = Math.round((x - base) / brickW);
      ctx.fillStyle = identity % 2 === 0 ? BRICK_DARK : BRICK_LIGHT;
      ctx.fillRect(x + vm / 2, y, brickW - vm, bh);
    }
  }

  // Rust ticks outside the wall prove every grout line stays level.
  const tick = 16 * scale;
  const tW = Math.max(1.5, 2 * scale);
  ctx.fillStyle = TICK;
  for (let row = 0; row <= ROWS; row++) {
    const y = Math.round(row * rowH);
    ctx.fillRect(0, y - tW / 2, tick, tW);
    ctx.fillRect(width - tick, y - tW / 2, tick, tW);
  }
}

layout();
render(0);

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

new ResizeObserver(layout).observe(box);
