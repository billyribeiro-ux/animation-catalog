/**
 * Fluid trail circles: pointer motion spawns translucent pastel circles along the swept
 * trajectory that expand smoothly, drift with inherited velocity, and dissolve cleanly.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SPAWN_STEP = 18; // minimum pixels of pointer travel between spawned circles
const LIFE = 2.8; // seconds before a circle fully dissolves
const START_RADIUS = 10; // initial radius of each spawned circle
const END_RADIUS = 76; // final expanded radius before dissolving
const DRIFT_INHERIT = 0.085; // fraction of pointer velocity inherited as gentle drift
const IDLE_PULSE_INTERVAL = 0.42; // seconds between soft resting ripples while hovered
const MAX_CIRCLES = 90; // cap on active circles for smooth rendering
const PALETTE = [
  [217, 94, 60],
  [52, 118, 198],
  [218, 154, 48],
  [66, 148, 120],
  [144, 92, 168],
];
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const countEl = document.querySelector('[data-count]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let colorIndex = 0;
let lastPulse = 0;
const circles = [];

const pointer = {
  x: 0,
  y: 0,
  lastX: 0,
  lastY: 0,
  vx: 0,
  vy: 0,
  active: false,
  hasLast: false,
};

function resize() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function spawnCircle(x, y, vx, vy, scale = 1, nowSec) {
  const color = PALETTE[colorIndex % PALETTE.length];
  colorIndex++;
  const jitterAngle = (colorIndex * 2.399) % (Math.PI * 2);
  circles.push({
    x,
    y,
    vx: vx * DRIFT_INHERIT + Math.cos(jitterAngle) * 10,
    vy: vy * DRIFT_INHERIT + Math.sin(jitterAngle) * 10 - 6,
    born: nowSec,
    startR: START_RADIUS * scale,
    endR: END_RADIUS * scale,
    color,
  });
  if (circles.length > MAX_CIRCLES) {
    circles.shift();
  }
}

stage.addEventListener('pointermove', (event) => {
  const rect = stage.getBoundingClientRect();
  const x = event.clientX - rect.left;
  const y = event.clientY - rect.top;
  const nowSec = performance.now() / 1000;

  if (!pointer.hasLast) {
    pointer.lastX = x;
    pointer.lastY = y;
    pointer.hasLast = true;
    pointer.active = true;
    lastPulse = nowSec;
    spawnCircle(x, y, 0, 0, 1.15, nowSec);
  } else {
    const dx = x - pointer.lastX;
    const dy = y - pointer.lastY;
    const dist = Math.hypot(dx, dy);
    pointer.vx = dx * 12;
    pointer.vy = dy * 12;

    if (dist >= SPAWN_STEP) {
      const steps = Math.min(8, Math.floor(dist / SPAWN_STEP));
      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        const sx = pointer.lastX + dx * t;
        const sy = pointer.lastY + dy * t;
        const speedScale = 0.85 + Math.min(0.6, dist / 180);
        spawnCircle(sx, sy, pointer.vx, pointer.vy, speedScale, nowSec);
      }
      pointer.lastX = x;
      pointer.lastY = y;
      lastPulse = nowSec;
    }
  }

  pointer.x = x;
  pointer.y = y;
  pointer.active = true;
});

stage.addEventListener('pointerleave', () => {
  pointer.active = false;
  pointer.hasLast = false;
});

function render(nowSec, dt) {
  ctx.clearRect(0, 0, width, height);

  // Subtle paper registration marks so Frame 0 reads as a poised gallery canvas
  ctx.save();
  ctx.strokeStyle = 'rgba(26, 25, 23, 0.08)';
  ctx.lineWidth = 1;
  const cx = width * 0.68;
  const cy = height * 0.5;
  ctx.beginPath();
  ctx.arc(cx, cy, 170, 0, Math.PI * 2);
  ctx.arc(cx, cy, 110, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  if (pointer.active && nowSec - lastPulse >= IDLE_PULSE_INTERVAL) {
    spawnCircle(pointer.x, pointer.y, 0, 0, 1.05, nowSec);
    lastPulse = nowSec;
  }

  const drag = Math.exp(-1.5 * dt);
  for (let i = circles.length - 1; i >= 0; i--) {
    const c = circles[i];
    const age = nowSec - c.born;
    if (age >= LIFE) {
      circles.splice(i, 1);
      continue;
    }

    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.vx *= drag;
    c.vy *= drag;

    const p = age / LIFE;
    const easeOut = 1 - (1 - p) ** 3;
    const radius = c.startR + (c.endR - c.startR) * easeOut;
    const fadeIn = Math.min(1, p / 0.12);
    const fadeOut = (1 - p) ** 1.4;
    const alpha = fadeIn * fadeOut;

    const [r, g, b] = c.color;
    ctx.beginPath();
    ctx.arc(c.x, c.y, radius, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${(0.24 * alpha).toFixed(3)})`;
    ctx.fill();
    ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${(0.52 * alpha).toFixed(3)})`;
    ctx.lineWidth = 1.25;
    ctx.stroke();
  }

  countEl.textContent = String(circles.length).padStart(2, '0');
}

new ResizeObserver(resize).observe(stage);
resize();
render(performance.now() / 1000, 0.016);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.08, Math.max(0.001, (now - last) / 1000));
  last = now;
  render(now / 1000, dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
