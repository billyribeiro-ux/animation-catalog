/**
 * Compass needle field. A grid of two-tone needles rests on north; the pointer becomes their
 * common pole and each needle rotates the short way round to face it. Turn rate scales with
 * proximity, so nearby needles snap round while distant ones trail behind like a wave. The
 * easing is exponential in a per-substep form, so the motion is frame-rate independent.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SPACING = 58; // px between needles
const NEEDLE = 42; // full needle length, px
const AIM_RADIUS = 680; // px beyond which needles keep turning only slowly
const TURN_NEAR = 12; // rad/s for the nearest needles
const TURN_FAR = 3; // rad/s at the falloff's edge
const RUST = 'rgba(179, 64, 30, 0.95)'; // north half of a needle
const TAIL = 'rgba(36, 31, 23, 0.4)'; // south half
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-field]');
const ctx = canvas.getContext('2d');
const bearingEl = document.querySelector('[data-bearing]');
const needlesEl = document.querySelector('[data-needles]');

const needles = [];
let width = 0;
let height = 0;
let px = -1e4;
let py = -1e4;
let hudTick = 0;

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = width;
  canvas.height = height;
  needles.length = 0;
  const cols = Math.ceil(width / SPACING) + 1;
  const rows = Math.ceil(height / SPACING) + 1;
  const ox = (width - (cols - 1) * SPACING) / 2;
  const oy = (height - (rows - 1) * SPACING) / 2;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      needles.push({ x: ox + c * SPACING, y: oy + r * SPACING, a: -Math.PI / 2, prox: 0 });
    }
  }
  needlesEl.textContent = `${needles.length} needles`;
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

// Shortest signed distance from angle a to angle b, in (-PI, PI].
const shortAngle = (a, b) => {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
};

function physics(h) {
  const active = px > -100;
  for (let i = 0; i < needles.length; i++) {
    const n = needles[i];
    let target = -Math.PI / 2;
    let prox = 0;
    if (active) {
      const dx = n.x - px;
      const dy = n.y - py;
      const dist = Math.sqrt(dx * dx + dy * dy);
      prox = Math.max(0, 1 - dist / AIM_RADIUS);
      target = Math.atan2(py - n.y, px - n.x);
    }
    n.prox = prox;
    const rate = TURN_FAR + (TURN_NEAR - TURN_FAR) * prox;
    n.a += shortAngle(n.a, target) * (1 - Math.exp(-h * rate));
  }
}

function render() {
  ctx.clearRect(0, 0, width, height);
  const half = NEEDLE / 2;
  ctx.lineWidth = 2;
  for (let i = 0; i < needles.length; i++) {
    const n = needles[i];
    const ca = Math.cos(n.a);
    const sa = Math.sin(n.a);
    ctx.globalAlpha = 0.55 + 0.45 * n.prox;
    ctx.strokeStyle = RUST;
    ctx.beginPath();
    ctx.moveTo(n.x, n.y);
    ctx.lineTo(n.x + ca * half, n.y + sa * half);
    ctx.stroke();
    ctx.strokeStyle = TAIL;
    ctx.beginPath();
    ctx.moveTo(n.x, n.y);
    ctx.lineTo(n.x - ca * half, n.y - sa * half);
    ctx.stroke();
    ctx.fillStyle = 'rgba(36, 31, 23, 0.6)';
    ctx.fillRect(n.x - 1, n.y - 1, 2, 2);
  }
  ctx.globalAlpha = 1;
}

let previous = performance.now();
function frame(now) {
  const dt = Math.min((now - previous) / 1000, 0.1);
  previous = now;
  const steps = Math.max(1, Math.min(4, Math.ceil(dt / 0.025)));
  for (let s = 0; s < steps; s++) physics(dt / steps);
  render();
  if (++hudTick % 10 === 0) {
    if (px > -100) {
      const deg = (Math.atan2(px - width / 2, height / 2 - py) * 180) / Math.PI;
      bearingEl.textContent = `${String(Math.round((deg + 360) % 360)).padStart(3, '0')}°`;
    } else {
      bearingEl.textContent = '—';
    }
  }
  requestAnimationFrame(frame);
}

new ResizeObserver(layout).observe(hero);
layout();
requestAnimationFrame(frame);
