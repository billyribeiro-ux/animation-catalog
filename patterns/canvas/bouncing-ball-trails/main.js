/**
 * Gravity-driven glowing spheres bouncing elastically inside a circular arena, leaving
 * crisp tapering parabolic arc trails and perimeter impact flashes. Physics runs in fixed
 * wall-clock substeps with warmup so trails are lush and lively from the first frame.
 */

// --- Tunables ---------------------------------------------------------------------------------
const GRAVITY = 780; // px/s^2 downward acceleration
const RESTITUTION = 0.996; // near-elastic circular wall reflection
const TRAIL_LENGTH = 72; // stored points per sphere parabolic ribbon
const SUBSTEP = 1 / 120; // fixed integration step in seconds
const WARMUP_SEC = 1.65; // seconds simulated before frame 0 so arcs are already drawn
const SPHERE_SPECS = [
  { color: '#ffbe5c', r: 7.5, xOff: -0.34, yOff: -0.42, vx: 175, vy: -90 },
  { color: '#5ee6ff', r: 7.0, xOff: -0.18, yOff: -0.52, vx: 210, vy: -40 },
  { color: '#ff6e7f', r: 7.5, xOff: 0.06, yOff: -0.48, vx: -190, vy: -75 },
  { color: '#6df2b0', r: 6.8, xOff: 0.28, yOff: -0.36, vx: -220, vy: -30 },
  { color: '#b48cff', r: 7.2, xOff: -0.05, yOff: -0.26, vx: 150, vy: -140 },
  { color: '#fff1d6', r: 6.4, xOff: 0.22, yOff: -0.18, vx: -155, vy: -125 },
];
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const bouncesEl = document.querySelector('[data-bounces]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1280;
let height = 720;
let cx = 820;
let cy = 360;
let arenaR = 265;
let bgGrad = null;
let totalBounces = 0;

// Pre-bake glow sprites for each sphere color
function makeGlow(hex) {
  const off = document.createElement('canvas');
  off.width = 64;
  off.height = 64;
  const c = off.getContext('2d');
  const g = c.createRadialGradient(32, 32, 2, 32, 32, 30);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.24, hex);
  g.addColorStop(0.58, hex + '50');
  g.addColorStop(1, hex + '00');
  c.fillStyle = g;
  c.fillRect(0, 0, 64, 64);
  return off;
}

const balls = [];
const impacts = [];

function resetBalls() {
  balls.length = 0;
  impacts.length = 0;
  totalBounces = 0;
  for (const spec of SPHERE_SPECS) {
    const x = cx + spec.xOff * arenaR;
    const y = cy + spec.yOff * arenaR;
    balls.push({
      x,
      y,
      vx: spec.vx,
      vy: spec.vy,
      r: spec.r,
      color: spec.color,
      glow: makeGlow(spec.color),
      trailX: new Float32Array(TRAIL_LENGTH).fill(x),
      trailY: new Float32Array(TRAIL_LENGTH).fill(y),
      head: 0,
      count: 1,
      sampleAcc: 0,
    });
  }
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const wide = width >= 920;
  const prevCx = cx;
  const prevCy = cy;
  const prevR = arenaR;
  cx = wide ? width * 0.64 : width * 0.5;
  cy = wide ? height * 0.5 : height * 0.62;
  arenaR = Math.min(width * (wide ? 0.31 : 0.42), height * 0.42);
  bgGrad = ctx.createRadialGradient(cx, cy, arenaR * 0.1, cx, cy, Math.max(width, height) * 0.72);
  bgGrad.addColorStop(0, '#131d2f');
  bgGrad.addColorStop(0.55, '#0b111c');
  bgGrad.addColorStop(1, '#070b12');

  if (balls.length === 0) {
    resetBalls();
  } else if (Math.abs(cx - prevCx) > 1 || Math.abs(cy - prevCy) > 1 || Math.abs(arenaR - prevR) > 1) {
    const scale = arenaR / prevR;
    for (const b of balls) {
      b.x = cx + (b.x - prevCx) * scale;
      b.y = cy + (b.y - prevCy) * scale;
      for (let i = 0; i < TRAIL_LENGTH; i++) {
        b.trailX[i] = cx + (b.trailX[i] - prevCx) * scale;
        b.trailY[i] = cy + (b.trailY[i] - prevCy) * scale;
      }
    }
  }
}

function step(dt) {
  for (const b of balls) {
    b.vy += GRAVITY * dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;

    // Circular arena reflection
    const dx = b.x - cx;
    const dy = b.y - cy;
    const dist = Math.hypot(dx, dy);
    const maxDist = arenaR - b.r;
    if (dist > maxDist && dist > 0.001) {
      const nx = dx / dist;
      const ny = dy / dist;
      b.x = cx + nx * maxDist;
      b.y = cy + ny * maxDist;
      const vn = b.vx * nx + b.vy * ny;
      if (vn > 0) {
        b.vx -= (1 + RESTITUTION) * vn * nx;
        b.vy -= (1 + RESTITUTION) * vn * ny;
        // Maintain lively energy so trajectories never collapse to the floor
        const speed = Math.hypot(b.vx, b.vy);
        if (speed < 320) {
          const boost = 380 / Math.max(1, speed);
          b.vx *= boost;
          b.vy *= boost;
        } else if (speed > 660) {
          const damp = 620 / speed;
          b.vx *= damp;
          b.vy *= damp;
        }
        totalBounces++;
        impacts.push({ x: cx + nx * arenaR, y: cy + ny * arenaR, color: b.color, age: 0 });
        if (impacts.length > 24) impacts.shift();
      }
    }

    // Record crisp trail samples every ~1/60s so parabolic ribbons stay long and smooth
    b.sampleAcc += dt;
    if (b.sampleAcc >= 1 / 60) {
      b.sampleAcc -= 1 / 60;
      b.head = (b.head + 1) % TRAIL_LENGTH;
      b.trailX[b.head] = b.x;
      b.trailY[b.head] = b.y;
      if (b.count < TRAIL_LENGTH) b.count++;
    }
  }

  for (let i = impacts.length - 1; i >= 0; i--) {
    impacts[i].age += dt;
    if (impacts[i].age > 0.65) impacts.splice(i, 1);
  }
}

function render() {
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // Precision drafting compass guides inside the arena
  ctx.strokeStyle = 'rgba(130, 175, 225, 0.08)';
  ctx.lineWidth = 1;
  for (const frac of [0.33, 0.66]) {
    ctx.beginPath();
    ctx.arc(cx, cy, arenaR * frac, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(cx - arenaR, cy);
  ctx.lineTo(cx + arenaR, cy);
  ctx.moveTo(cx, cy - arenaR);
  ctx.lineTo(cx, cy + arenaR);
  ctx.stroke();

  // Outer arena boundary ring
  ctx.strokeStyle = 'rgba(148, 206, 255, 0.36)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, arenaR, 0, Math.PI * 2);
  ctx.stroke();

  // Parabolic arc trails with additive glow
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  for (const b of balls) {
    const n = b.count;
    for (let i = 1; i < n; i++) {
      const idx0 = (b.head - i + TRAIL_LENGTH) % TRAIL_LENGTH;
      const idx1 = (b.head - i + 1 + TRAIL_LENGTH) % TRAIL_LENGTH;
      const frac = 1 - i / n;
      ctx.strokeStyle = b.color;
      ctx.globalAlpha = frac * frac * 0.85;
      ctx.lineWidth = frac * 4.2 + 0.6;
      ctx.beginPath();
      ctx.moveTo(b.trailX[idx0], b.trailY[idx0]);
      ctx.lineTo(b.trailX[idx1], b.trailY[idx1]);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    const gSize = b.r * 6.4;
    ctx.drawImage(b.glow, b.x - gSize * 0.5, b.y - gSize * 0.5, gSize, gSize);
  }

  // Impact ripples on the arena perimeter
  for (const imp of impacts) {
    const p = imp.age / 0.65;
    ctx.strokeStyle = imp.color;
    ctx.globalAlpha = (1 - p) * 0.85;
    ctx.lineWidth = 2 * (1 - p) + 0.5;
    ctx.beginPath();
    ctx.arc(imp.x, imp.y, 4 + p * 26, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  // Crisp white sphere cores on top
  for (const b of balls) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r * 0.56, 0, Math.PI * 2);
    ctx.fill();
  }

  bouncesEl.textContent = String(totalBounces).padStart(3, '0');
}

new ResizeObserver(layout).observe(hero);
layout();
// Simulate warmup seconds so frame 0 already shows rich multi-bounce parabolic trails
const warmupSteps = Math.round(WARMUP_SEC / SUBSTEP);
for (let i = 0; i < warmupSteps; i++) step(SUBSTEP);
render();

let last = performance.now();
function frame(now) {
  let elapsed = Math.min(0.35, Math.max(0, (now - last) / 1000));
  last = now;
  while (elapsed >= SUBSTEP) {
    step(SUBSTEP);
    elapsed -= SUBSTEP;
  }
  if (elapsed > 0.001) step(elapsed);
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
