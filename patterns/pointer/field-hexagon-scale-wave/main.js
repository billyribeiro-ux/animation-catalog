/**
 * Hexagon scale dome. A honeycomb of flat-top cells rests on a faint stroke; a soft Gaussian
 * dome under the pointer scales cells up, lifts them off a drop shadow and glows teal at the
 * crown. A slow ripple ring breathes outward from the centre when the pointer is idle, so the
 * wall never dies. Cells are bucketed into eight style ramps to avoid per-cell string work.
 */

// --- Tunables ---------------------------------------------------------------------------------
const HEX_R = 18; // resting cell radius, px
const DOME_SIGMA = 150; // px; Gaussian width of the dome under the pointer
const DOME_SCALE = 0.5; // extra scale at the dome's crown
const LIFT = 7; // px the crown rises
const RIPPLE_AMP = 0.05; // idle ripple scale amplitude
const RIPPLE_SPEED = 150; // px/s the idle ring travels outward
const RIPPLE_WIDTH = 110; // px width of the idle ring
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-field]');
const ctx = canvas.getContext('2d');

// Eight style ramps from the resting whisper to the glowing crown.
const STROKES = [];
const FILLS = [];
const SHADOWS = [];
for (let i = 0; i < 8; i++) {
  const t = i / 7;
  const r = Math.round(148 + (94 - 148) * t);
  const g = Math.round(178 + (234 - 178) * t);
  const b = Math.round(184 + (212 - 184) * t);
  STROKES.push(`rgba(${r}, ${g}, ${b}, ${(0.2 + 0.65 * t).toFixed(2)})`);
  FILLS.push(`rgba(94, 234, 212, ${(0.32 * t).toFixed(3)})`);
  SHADOWS.push(`rgba(0, 0, 0, ${(0.32 * t).toFixed(3)})`);
}

const cells = [];
let width = 0;
let height = 0;
let px = -1e4;
let py = -1e4;

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = width;
  canvas.height = height;
  cells.length = 0;
  const stepX = HEX_R * 1.5;
  const stepY = Math.sqrt(3) * HEX_R;
  const cols = Math.ceil(width / stepX) + 1;
  const rows = Math.ceil(height / stepY) + 1;
  for (let c = 0; c < cols; c++) {
    const offset = (c % 2) * stepY * 0.5;
    for (let r = 0; r < rows; r++) {
      cells.push({ x: c * stepX, y: offset + r * stepY });
    }
  }
}

window.addEventListener('pointermove', (event) => {
  px = event.clientX;
  py = event.clientY;
});
document.addEventListener('pointerout', (event) => {
  if (!event.relatedTarget) {
    px = -1e4;
    py = -1e4;
  }
});

function hexPath(cx, cy, radius) {
  ctx.moveTo(cx + radius, cy);
  for (let i = 1; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    ctx.lineTo(cx + Math.cos(a) * radius, cy + Math.sin(a) * radius);
  }
  ctx.closePath();
}

function render(t) {
  ctx.clearRect(0, 0, width, height);
  const reach = Math.max(width, height) * 0.7 + RIPPLE_WIDTH * 2;
  const ring = (t * RIPPLE_SPEED) % reach;
  const fade = 1 - ring / reach;
  const active = px > -100;
  ctx.lineWidth = 1;
  for (let i = 0; i < cells.length; i++) {
    const cell = cells[i];
    const dx = cell.x - px;
    const dy = cell.y - py;
    const d = Math.sqrt(dx * dx + dy * dy);
    // Gaussian dome under the pointer, plus the idle ring breathing outward.
    const dome = active ? Math.exp(-((d / DOME_SIGMA) ** 2)) : 0;
    const ripple = RIPPLE_AMP * fade * Math.exp(-(((d - ring) / RIPPLE_WIDTH) ** 2));
    const scale = 1 + dome * DOME_SCALE + ripple;
    const bucket = Math.min(7, (dome * 8) | 0);
    const rise = dome * LIFT;
    if (bucket >= 3) {
      ctx.fillStyle = SHADOWS[bucket];
      ctx.beginPath();
      hexPath(cell.x, cell.y - rise + 2 + bucket * 0.4, HEX_R * scale);
      ctx.fill();
      ctx.fillStyle = FILLS[bucket];
      ctx.beginPath();
      hexPath(cell.x, cell.y - rise, HEX_R * scale);
      ctx.fill();
    }
    ctx.strokeStyle = STROKES[bucket];
    ctx.beginPath();
    hexPath(cell.x, cell.y - rise, HEX_R * scale);
    ctx.stroke();
  }
}

let previous = performance.now();
function frame(now) {
  const t = now / 1000;
  previous = now;
  render(t);
  requestAnimationFrame(frame);
}

new ResizeObserver(layout).observe(hero);
layout();
requestAnimationFrame(frame);
