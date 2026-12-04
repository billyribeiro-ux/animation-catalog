/**
 * Nested tangent Apollonian circles pulsing in a geometric stained-glass palette.
 * Built once using Descartes' complex curvature reflection formula (Vieta root-flipping),
 * then rendered with dark lead cames and a continuous radial jewel-light wave.
 */

// --- Tunables ---------------------------------------------------------------------------------
const MAX_DEPTH = 6; // recursion depth for Descartes circle reflections
const MIN_RADIUS = 0.014; // smallest normalized circle radius kept in the rose window
const ROT_SPEED = 0.16; // continuous rose rotation in radians/sec
const WAVE_SPEED = 2.6; // luminous stained-glass wave speed in radians/sec
const PULSE_SCALE = 0.055; // gentle per-pane radial breathing factor
// ---------------------------------------------------------------------------------------------

const PALETTE = [
  [350, 74, 48], // ruby crimson
  [36, 86, 54],  // cathedral amber
  [212, 76, 48], // cobalt glass
  [172, 68, 42], // verdigris teal
  [276, 62, 52], // amethyst violet
  [18, 82, 52],  // burnt vermilion
];

function makeCircle(k, x, y, depth) {
  return {
    k,
    r: Math.abs(1 / k),
    x,
    y,
    zkx: x * k,
    zky: y * k,
    depth,
    dist: Math.hypot(x, y),
    angle: Math.atan2(y, x),
  };
}

function reflect(a, b, c, old, depth) {
  const k = 2 * (a.k + b.k + c.k) - old.k;
  const zkx = 2 * (a.zkx + b.zkx + c.zkx) - old.zkx;
  const zky = 2 * (a.zky + b.zky + c.zky) - old.zky;
  if (k <= 0) return null;
  return makeCircle(k, zkx / k, zky / k, depth);
}

// Symmetric 3-fold initial Descartes quadruple inside the unit circle.
const circles = [];
const SQRT3 = Math.sqrt(3);
const R_INIT = 2 * SQRT3 - 3; // exact radius of 3 mutually tangent circles inside r=1
const K_INIT = 1 / R_INIT;
const DIST_INIT = 1 - R_INIT;

const c0 = makeCircle(-1, 0, 0, 0);
const seeds = [0, 1, 2].map((i) => {
  const a = -Math.PI / 2 + (i * Math.PI * 2) / 3;
  return makeCircle(K_INIT, Math.cos(a) * DIST_INIT, Math.sin(a) * DIST_INIT, 1);
});
circles.push(...seeds);

function expand(a, b, c, old, depth) {
  if (depth > MAX_DEPTH) return;
  const next = reflect(a, b, c, old, depth);
  if (!next || next.r < MIN_RADIUS) return;
  circles.push(next);
  expand(a, b, next, c, depth + 1);
  expand(a, c, next, b, depth + 1);
  expand(b, c, next, a, depth + 1);
}

expand(seeds[0], seeds[1], seeds[2], c0, 2);
expand(c0, seeds[1], seeds[2], seeds[0], 2);
expand(c0, seeds[0], seeds[2], seeds[1], 2);
expand(c0, seeds[0], seeds[1], seeds[2], 2);

// Assign deterministic jewel hue index based on depth and angular sector.
for (let i = 0; i < circles.length; i++) {
  const c = circles[i];
  const sector = Math.floor(((c.angle + Math.PI) / (Math.PI * 2)) * 6) % 6;
  c.colorIdx = (c.depth + sector) % PALETTE.length;
}

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const panesEl = document.querySelector('[data-panes]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
panesEl.textContent = String(circles.length);

let width = 1;
let height = 1;
let cx = 0;
let cy = 0;
let radius = 1;
let aura = null;

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  const side = width >= 900;
  radius = Math.min(side ? width * 0.28 : width * 0.42, side ? height * 0.43 : height * 0.28);
  cx = side ? width * 0.69 : width * 0.5;
  cy = side ? height * 0.5 : height * 0.69;

  aura = ctx.createRadialGradient(cx, cy, radius * 0.15, cx, cy, radius * 1.45);
  aura.addColorStop(0, 'rgba(242, 180, 75, 0.16)');
  aura.addColorStop(0.65, 'rgba(54, 108, 188, 0.08)');
  aura.addColorStop(1, 'rgba(13, 14, 19, 0)');
}

function render(now) {
  const t = now + 1.1;
  const rot = t * ROT_SPEED;
  const cosR = Math.cos(rot);
  const sinR = Math.sin(rot);

  ctx.fillStyle = '#0d0e13';
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = aura;
  ctx.fillRect(0, 0, width, height);

  // Outer stone rose-window bezel and dark stained-glass backing disk.
  ctx.beginPath();
  ctx.arc(cx, cy, radius + 12, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(243, 239, 232, 0.14)';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, radius + 2, 0, Math.PI * 2);
  ctx.fillStyle = '#12141c';
  ctx.fill();
  ctx.strokeStyle = '#2d3140';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Draw all nested Apollonian stained-glass panes.
  for (let i = 0; i < circles.length; i++) {
    const c = circles[i];
    const rx = c.x * cosR - c.y * sinR;
    const ry = c.x * sinR + c.y * cosR;
    const px = cx + rx * radius;
    const py = cy + ry * radius;

    const wave = Math.sin(c.dist * 7.5 - t * WAVE_SPEED + c.depth * 0.65);
    const pulse = 0.5 + 0.5 * wave;
    const pr = Math.max(1.2, c.r * radius * (1 - PULSE_SCALE * (1 - pulse)) - 0.8);

    const [h0, s0, l0] = PALETTE[c.colorIdx];
    const hue = (h0 + wave * 16 + t * 10) % 360;
    const sat = Math.min(96, s0 + pulse * 14);
    const light = l0 - 11 + pulse * 24;

    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.fillStyle = `hsl(${hue.toFixed(1)}, ${sat.toFixed(0)}%, ${light.toFixed(0)}%)`;
    ctx.fill();

    // Dark lead came separating adjacent panes.
    ctx.lineWidth = c.depth <= 2 ? 2.4 : 1.3;
    ctx.strokeStyle = '#090a0e';
    ctx.stroke();

    // Inner bevel light ring on prominent stained-glass panes.
    if (pr > 14) {
      ctx.beginPath();
      ctx.arc(px, py, pr * 0.78, -Math.PI * 0.78 + rot * 0.5, -Math.PI * 0.15 + rot * 0.5);
      ctx.strokeStyle = `rgba(255, 250, 236, ${(0.18 + pulse * 0.34).toFixed(3)})`;
      ctx.lineWidth = Math.max(1, pr * 0.055);
      ctx.stroke();
    }
  }

  // Crisp outer lead rim to seal the rose window.
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.strokeStyle = '#090a0e';
  ctx.lineWidth = 4;
  ctx.stroke();
}

new ResizeObserver(layout).observe(hero);
layout();
render(0);

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
