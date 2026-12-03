/**
 * Vortex spiral cursor: pointer movement injects angular energy that tightens and spins
 * a multi-arm glowing spiral of micro-dots around a damped cursor center. When stationary,
 * the twist slowly unwinds into a calm constellation halo.
 */

// --- Tunables ---------------------------------------------------------------------------------
const DOT_COUNT = 165; // total glowing micro-dots distributed across all spiral arms
const ARMS = 3; // number of symmetric spiral arms
const MIN_RADIUS = 14; // innermost orbit radius in px
const MAX_RADIUS = 168; // outermost radius when unwound in px
const CONTRACT_RATIO = 0.28; // how much the vortex tightens inward at peak spin
const MIN_TWIST = 0.72; // gentle resting turns when stationary
const MAX_TWIST = 3.9; // tight spiral turns when energized by pointer motion
const BASE_OMEGA = 0.35; // gentle idle rotation speed (rad/s)
const MAX_OMEGA = 5.4; // peak angular velocity when actively moving (rad/s)
const FOLLOW_RATE = 7.2; // exponential cursor tracking rate (1/s)
const UNWIND_RATE = 0.58; // rate at which angular energy unwinds when still (1/s)
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const omegaEl = document.querySelector('[data-omega]');
const twistEl = document.querySelector('[data-twist]');
const stateEl = document.querySelector('[data-state]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;

// Pre-render soft glowing micro-dot sprites once to avoid per-frame gradient allocations
function makeDotSprite(coreColor, midColor, outerColor) {
  const size = 32;
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const octx = off.getContext('2d');
  const g = octx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, coreColor);
  g.addColorStop(0.28, midColor);
  g.addColorStop(0.65, outerColor);
  g.addColorStop(1, 'rgba(0, 0, 0, 0)');
  octx.fillStyle = g;
  octx.fillRect(0, 0, size, size);
  return off;
}

const sprites = [
  makeDotSprite('#ffffff', 'rgba(130, 232, 255, 0.92)', 'rgba(84, 196, 255, 0.16)'),
  makeDotSprite('#f4f0ff', 'rgba(176, 152, 255, 0.88)', 'rgba(128, 96, 255, 0.14)'),
  makeDotSprite('#ebfdff', 'rgba(110, 245, 224, 0.88)', 'rgba(72, 200, 190, 0.14)'),
];

const dots = Array.from({ length: DOT_COUNT }, (_, i) => {
  const arm = i % ARMS;
  const rank = Math.floor(i / ARMS) / (DOT_COUNT / ARMS);
  return {
    arm,
    t: Math.pow(rank, 0.88),
    sprite: sprites[arm % sprites.length],
    size: 5 + (1 - rank) * 8.5,
    phaseOffset: (i * 0.6180339) % 1,
  };
});

const state = {
  tx: 0,
  ty: 0,
  cx: 0,
  cy: 0,
  angle: 0.4,
  energy: 0.04,
  twist: MIN_TWIST,
  spinDir: 1,
  moved: false,
  lastPx: null,
  lastPy: null,
};

function layout() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (!state.moved) {
    state.tx = state.cx = width * 0.68;
    state.ty = state.cy = height * 0.5;
  }
}

new ResizeObserver(layout).observe(stage);
layout();

function onPointerMove(event) {
  const rect = stage.getBoundingClientRect();
  const px = event.clientX - rect.left;
  const py = event.clientY - rect.top;

  if (state.lastPx !== null) {
    const dx = px - state.lastPx;
    const dy = py - state.lastPy;
    const step = Math.hypot(dx, dy);
    if (step > 0.5) {
      state.energy = Math.min(1, state.energy + step * 0.0085);
      if (Math.abs(dx) > 1.5) state.spinDir = dx >= 0 ? 1 : -1;
    }
  } else {
    state.energy = 0.88;
  }
  state.lastPx = px;
  state.lastPy = py;
  state.tx = px;
  state.ty = py;
  state.moved = true;
}

window.addEventListener('pointermove', onPointerMove, { passive: true });

let lastTime = performance.now();

function frame(now) {
  const dt = Math.min(0.2, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;

  const follow = 1 - Math.exp(-FOLLOW_RATE * dt);
  const dx = state.tx - state.cx;
  const dy = state.ty - state.cy;
  state.cx += dx * follow;
  state.cy += dy * follow;

  // Motion of the trailing vortex also keeps spin fed while catching up
  const trailSpeed = Math.hypot(dx, dy);
  if (trailSpeed > 18) {
    state.energy = Math.min(1, state.energy + trailSpeed * 0.0018 * dt);
  }

  // Smoothly unwind when stationary
  state.energy *= Math.exp(-UNWIND_RATE * dt);
  const targetTwist = MIN_TWIST + state.energy * (MAX_TWIST - MIN_TWIST);
  state.twist += (targetTwist - state.twist) * (1 - Math.exp(-5.5 * dt));

  const omega = BASE_OMEGA + state.energy * MAX_OMEGA;
  state.angle += omega * state.spinDir * dt;

  ctx.clearRect(0, 0, width, height);

  // Subtle central vortex core glow
  const coreRadius = 26 + state.energy * 36;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 0.16 + state.energy * 0.34;
  ctx.drawImage(sprites[0], state.cx - coreRadius, state.cy - coreRadius, coreRadius * 2, coreRadius * 2);

  // Delicate luminous filament traces connecting each spiral arm
  const outerR = MAX_RADIUS * (1 - state.energy * CONTRACT_RATIO);
  const armSpacing = (Math.PI * 2) / ARMS;
  for (let arm = 0; arm < ARMS; arm++) {
    ctx.beginPath();
    const steps = 42;
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const r = MIN_RADIUS + t * (outerR - MIN_RADIUS);
      const theta = state.angle + arm * armSpacing + t * state.twist * Math.PI * 2;
      const x = state.cx + Math.cos(theta) * r;
      const y = state.cy + Math.sin(theta) * r;
      if (s === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = arm === 1 ? 'rgba(162, 138, 255, 0.22)' : 'rgba(118, 226, 255, 0.24)';
    ctx.lineWidth = 0.8 + state.energy * 0.6;
    ctx.globalAlpha = 0.18 + state.energy * 0.55;
    ctx.stroke();
  }

  // Draw glowing micro-dots along the spiral arms
  for (let i = 0; i < dots.length; i++) {
    const d = dots[i];
    const r = MIN_RADIUS + d.t * (outerR - MIN_RADIUS);
    const theta = state.angle + d.arm * armSpacing + d.t * state.twist * Math.PI * 2;
    const jitter = (1 - state.energy) * Math.sin(now * 0.0014 + d.phaseOffset * 12) * 5;
    const x = state.cx + Math.cos(theta) * (r + jitter);
    const y = state.cy + Math.sin(theta) * (r + jitter);
    const s = d.size * (0.85 + state.energy * 0.45);
    ctx.globalAlpha = (0.28 + (1 - d.t) * 0.48 + state.energy * 0.28) * Math.min(1, (1 - d.t) * 3.4 + 0.15);
    ctx.drawImage(d.sprite, x - s * 0.5, y - s * 0.5, s, s);
  }
  ctx.restore();

  omegaEl.textContent = `${omega.toFixed(2)} rad/s`;
  twistEl.textContent = `${state.twist.toFixed(2)} turns`;
  stateEl.textContent = state.energy > 0.35 ? 'SPINNING' : state.energy > 0.12 ? 'UNWINDING' : 'UNWOUND';

  requestAnimationFrame(frame);
}

frame(lastTime);
