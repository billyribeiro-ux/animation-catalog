/**
 * Isometric cube lattice in elevation waves. Each lattice cell is a column whose
 * height is the sum of two travelling sine waves plus a slow breath; columns are
 * drawn back-to-front as three flat fills, and the whole field renders into a
 * half-resolution buffer that CSS scales up, which keeps the software renderer
 * comfortable.
 */

// --- Tunables ---------------------------------------------------------------------------------
const HALF_W = 34; // half width of a cube top face, px
const WAVE_A = 13; // amplitude of the wave along i
const WAVE_B = 11; // amplitude of the wave along j
const BREATH = 5; // amplitude of the slow global breath
const BASE_HEIGHT = 20; // resting column height, px
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const phaseEl = document.querySelector('[data-phase]');
const cellsEl = document.querySelector('[data-cells]');
const SCALE = 0.62; // render buffer scale; CSS scales the canvas back up

const HALF_H = HALF_W / 2;
const TOP = '#f7f3e9';
const LEFT = '#bcb4a0';
const RIGHT = '#968c74';
const CREST = '#cf4a2b';
const CREST_LIT = '#e7b08f';

let width = 1;
let height = 1;
let cells = [];

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * SCALE);
  canvas.height = Math.round(height * SCALE);
  const cx = width / 2;
  const cy = height / 2 - (BASE_HEIGHT + BREATH) * 0.5;
  const span = Math.ceil((width / (2 * HALF_W)) + (height / HALF_H));
  cells = [];
  for (let i = 0; i <= span; i++) {
    for (let j = 0; j <= span; j++) {
      const x = cx + (i - j) * HALF_W;
      const y = cy + (i + j) * HALF_H;
      if (x < -HALF_W || x > width + HALF_W || y - HALF_H > height || y < 0) continue;
      cells.push({ i, j, x, y });
    }
  }
  // paint order: back to front
  cells.sort((a, b) => a.i + a.j - (b.i + b.j));
  cellsEl.textContent = String(cells.length);
}

function elevation(cell, t) {
  return WAVE_A * Math.sin(cell.i * 0.52 - t * 2.1) + WAVE_B * Math.sin(cell.j * 0.47 + t * 1.6) + BREATH * Math.sin((cell.i + cell.j) * 0.24 + t * 0.8);
}

function render(now) {
  const t = now / 1000;
  ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
  ctx.clearRect(0, 0, width, height);
  for (let n = 0; n < cells.length; n++) {
    const cell = cells[n];
    const e = elevation(cell, t);
    const h = Math.max(3, BASE_HEIGHT + e);
    const { x, y } = cell;
    const topY = y - h;
    // right face
    ctx.fillStyle = RIGHT;
    ctx.beginPath();
    ctx.moveTo(x + HALF_W, topY);
    ctx.lineTo(x, topY + HALF_H);
    ctx.lineTo(x, topY + HALF_H + h);
    ctx.lineTo(x + HALF_W, topY + h);
    ctx.closePath();
    ctx.fill();
    // left face
    ctx.fillStyle = LEFT;
    ctx.beginPath();
    ctx.moveTo(x - HALF_W, topY);
    ctx.lineTo(x, topY + HALF_H);
    ctx.lineTo(x, topY + HALF_H + h);
    ctx.lineTo(x - HALF_W, topY + h);
    ctx.closePath();
    ctx.fill();
    // top face; crests warm to terracotta
    ctx.fillStyle = e > 16 ? CREST : e > 9 ? CREST_LIT : TOP;
    ctx.beginPath();
    ctx.moveTo(x, topY - HALF_H);
    ctx.lineTo(x + HALF_W, topY);
    ctx.lineTo(x, topY + HALF_H);
    ctx.lineTo(x - HALF_W, topY);
    ctx.closePath();
    ctx.fill();
  }
  phaseEl.textContent = ((t % 3.6) / 3.6).toFixed(2);
}

new ResizeObserver(layout).observe(hero);
layout();

function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
