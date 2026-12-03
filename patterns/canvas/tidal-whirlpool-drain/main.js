/**
 * Tidal whirlpool drain.
 *
 * Models a 2D Rankine/Burgers sink vortex where spiral foam streaks and floating debris
 * accelerate in angular speed as their radius decreases (conserving angular momentum) before
 * plunging into the dark central drain eye and respawning at the outer tidal rim.
 */

// --- Tunables ---------------------------------------------------------------------------------
const STREAK_COUNT = 680; // spiral current streaks tracing the vortex field
const DEBRIS_COUNT = 64; // floating timber, kelp, leaf, and foam rafts drawn inward
const SPIN_STRENGTH = 240; // tangential circulation factor (higher = tighter faster spin)
const DRAIN_PULL = 48; // inward radial suction rate
const CORE_RADIUS = 24; // radius of the dark central drain eye at 720px height
const VORTEX_CENTER_X = 0.65; // normalized horizontal position of the drain
const VORTEX_CENTER_Y = 0.52; // normalized vertical position of the drain
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1280;
let height = 720;
let scale = 1;
let cx = 830;
let cy = 374;
let maxR = 460;
let bgCanvas = null;

let seed = 7309;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

// Spiral current streak pool (polar coordinates for zero-drift orbital motion).
const sr = new Float32Array(STREAK_COUNT);
const sa = new Float32Array(STREAK_COUNT);
const sLen = new Float32Array(STREAK_COUNT);
const sWidth = new Float32Array(STREAK_COUNT);
const sTone = new Uint8Array(STREAK_COUNT);

// Floating debris pool.
const dr = new Float32Array(DEBRIS_COUNT);
const da = new Float32Array(DEBRIS_COUNT);
const dSpin = new Float32Array(DEBRIS_COUNT);
const dSize = new Float32Array(DEBRIS_COUNT);
const dKind = new Uint8Array(DEBRIS_COUNT); // 0 = driftwood, 1 = leaf/kelp, 2 = foam cluster

function spawnStreak(i, randomRadius) {
  const core = CORE_RADIUS * scale;
  sr[i] = randomRadius
    ? core + Math.pow(rand(), 0.72) * (maxR - core)
    : maxR * (0.86 + rand() * 0.24);
  sa[i] = rand() * Math.PI * 2;
  sLen[i] = 0.14 + rand() * 0.26;
  sWidth[i] = (0.9 + rand() * 1.9) * scale;
  sTone[i] = rand() > 0.78 ? 1 : 0;
}

function spawnDebris(i, randomRadius) {
  const core = CORE_RADIUS * scale;
  dr[i] = randomRadius
    ? core * 1.4 + Math.pow(rand(), 0.78) * (maxR * 0.94 - core * 1.4)
    : maxR * (0.88 + rand() * 0.18);
  da[i] = rand() * Math.PI * 2;
  dSpin[i] = (rand() - 0.5) * 4;
  dSize[i] = (7 + rand() * 11) * scale;
  dKind[i] = i % 3;
}

function buildBackdrop() {
  bgCanvas = document.createElement('canvas');
  bgCanvas.width = Math.round(width * DPR);
  bgCanvas.height = Math.round(height * DPR);
  const g = bgCanvas.getContext('2d');
  g.setTransform(DPR, 0, 0, DPR, 0, 0);

  // Deep tidal basin gradient radiating outward from the vortex funnel.
  const grad = g.createRadialGradient(cx, cy, CORE_RADIUS * scale * 0.4, cx, cy, maxR * 1.15);
  grad.addColorStop(0.0, '#010305');
  grad.addColorStop(0.08, '#04121b');
  grad.addColorStop(0.24, '#092735');
  grad.addColorStop(0.55, '#0a1f2b');
  grad.addColorStop(0.85, '#07141d');
  grad.addColorStop(1.0, '#050b11');
  g.fillStyle = grad;
  g.fillRect(0, 0, width, height);

  // Faint bathymetric rings emphasizing funnel depth.
  for (let k = 1; k <= 8; k++) {
    const r = (k / 8) * maxR;
    g.strokeStyle = `rgba(92, 206, 198, ${0.065 - k * 0.005})`;
    g.lineWidth = 1;
    g.beginPath();
    g.arc(cx, cy, r, 0, Math.PI * 2);
    g.stroke();
  }
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  scale = Math.min(width / 1280, height / 720);

  cx = width * VORTEX_CENTER_X;
  cy = height * VORTEX_CENTER_Y;
  maxR = Math.min(width * 0.48, height * 0.62);

  buildBackdrop();
  for (let i = 0; i < STREAK_COUNT; i++) spawnStreak(i, true);
  for (let i = 0; i < DEBRIS_COUNT; i++) spawnDebris(i, true);
  for (let s = 0; s < 60; s++) step(1 / 60);
}

function step(dt) {
  const core = CORE_RADIUS * scale;
  const spin = SPIN_STRENGTH * scale;
  const pull = DRAIN_PULL * scale;

  for (let i = 0; i < STREAK_COUNT; i++) {
    const r = Math.max(core * 0.6, sr[i]);
    // Angular velocity grows sharply near the core (Rankine vortex outside eye).
    const omega = spin / (Math.pow(r, 0.88) + 12 * scale);
    const radialVel = pull * (0.45 + (core * 2.2) / (r + core));
    sa[i] += omega * dt;
    sr[i] -= radialVel * dt;
    if (sr[i] < core * 0.78) {
      spawnStreak(i, false);
    }
  }

  for (let i = 0; i < DEBRIS_COUNT; i++) {
    const r = Math.max(core * 0.6, dr[i]);
    const omega = (spin * 0.92) / (Math.pow(r, 0.88) + 14 * scale);
    const radialVel = pull * (0.48 + (core * 2.4) / (r + core));
    da[i] += omega * dt;
    dr[i] -= radialVel * dt;
    dSpin[i] += omega * 1.3 * dt;
    if (dr[i] < core * 0.82) {
      spawnDebris(i, false);
    }
  }
}

function drawDebrisPiece(x, y, angle, size, kind, sinkFactor) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  const s = size * (0.35 + 0.65 * sinkFactor);
  ctx.globalAlpha = Math.min(1, sinkFactor * 1.4);

  if (kind === 0) {
    // Weathered driftwood splinter.
    ctx.fillStyle = '#c8965c';
    ctx.beginPath();
    ctx.roundRect(-s * 0.9, -s * 0.22, s * 1.8, s * 0.44, s * 0.16);
    ctx.fill();
    ctx.fillStyle = '#ebd0a7';
    ctx.fillRect(-s * 0.6, -s * 0.14, s * 0.9, s * 0.12);
  } else if (kind === 1) {
    // Curved kelp frond / floating tide leaf.
    ctx.fillStyle = '#73b37d';
    ctx.beginPath();
    ctx.ellipse(0, 0, s * 0.72, s * 0.32, 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#a9ddb0';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-s * 0.55, 0);
    ctx.lineTo(s * 0.55, 0);
    ctx.stroke();
  } else {
    // Seafoam raft cluster.
    ctx.fillStyle = 'rgba(222, 248, 246, 0.88)';
    ctx.beginPath();
    ctx.arc(-s * 0.24, 0, s * 0.34, 0, Math.PI * 2);
    ctx.arc(s * 0.2, -s * 0.12, s * 0.26, 0, Math.PI * 2);
    ctx.arc(s * 0.08, s * 0.2, s * 0.22, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function render(time) {
  ctx.drawImage(bgCanvas, 0, 0, width, height);

  const core = CORE_RADIUS * scale;

  // Large sweeping logarithmic spiral foam arms rotating around the funnel.
  ctx.lineCap = 'round';
  for (let arm = 0; arm < 5; arm++) {
    const baseAngle = time * 0.72 + (arm / 5) * Math.PI * 2;
    ctx.beginPath();
    const steps = 44;
    for (let k = 0; k <= steps; k++) {
      const u = k / steps;
      const r = core * 1.05 + Math.pow(u, 1.35) * (maxR - core);
      const theta = baseAngle - u * 4.4;
      const px = cx + Math.cos(theta) * r;
      const py = cy + Math.sin(theta) * r;
      if (k === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.strokeStyle = 'rgba(84, 210, 198, 0.11)';
    ctx.lineWidth = 10 * scale;
    ctx.stroke();

    ctx.strokeStyle = 'rgba(198, 246, 244, 0.16)';
    ctx.lineWidth = 2.4 * scale;
    ctx.stroke();
  }

  // Pulsing inward suction rings converging on the drain eye.
  for (let ring = 0; ring < 4; ring++) {
    const p = 1 - ((time * 0.45 + ring * 0.25) % 1);
    const r = core + p * p * (maxR * 0.78);
    ctx.strokeStyle = `rgba(116, 224, 218, ${Math.sin(p * Math.PI) * 0.22})`;
    ctx.lineWidth = 1.4 * scale;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Individual spiral water current streaks.
  for (let i = 0; i < STREAK_COUNT; i++) {
    const r = sr[i];
    const norm = Math.max(0, Math.min(1, (r - core) / (maxR - core)));
    const arcSpan = sLen[i] * (0.65 + (1 - norm) * 1.15);
    const a1 = sa[i];
    const a0 = a1 - arcSpan;
    const alpha = Math.sin(Math.pow(norm, 0.65) * Math.PI) * (sTone[i] ? 0.78 : 0.48);

    ctx.strokeStyle = sTone[i]
      ? `rgba(220, 250, 248, ${alpha})`
      : `rgba(74, 196, 194, ${alpha})`;
    ctx.lineWidth = sWidth[i] * (0.6 + 0.5 * norm);
    ctx.beginPath();
    ctx.arc(cx, cy, r, a0, a1);
    ctx.stroke();
  }

  // Floating debris pieces accelerating and spiraling inward toward the drain.
  for (let i = 0; i < DEBRIS_COUNT; i++) {
    const r = dr[i];
    const a = da[i];
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    const sinkFactor = Math.max(0, Math.min(1, (r - core * 0.8) / (maxR * 0.35)));
    // Align debris along the inward spiral tangent.
    const tangent = a + Math.PI * 0.5 + 0.22;
    drawDebrisPiece(x, y, tangent + Math.sin(dSpin[i]) * 0.22, dSize[i], dKind[i], sinkFactor);
  }
  ctx.globalAlpha = 1;

  // Dark recessed central drain eye with glossy inner whirl lip.
  ctx.fillStyle = '#010407';
  ctx.beginPath();
  ctx.arc(cx, cy, core * 0.96, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(130, 232, 224, 0.55)';
  ctx.lineWidth = 2.2 * scale;
  ctx.beginPath();
  ctx.arc(cx, cy, core * 1.08, time * 2.4, time * 2.4 + Math.PI * 1.35);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(232, 252, 250, 0.45)';
  ctx.lineWidth = 1.4 * scale;
  ctx.beginPath();
  ctx.arc(cx, cy, core * 1.42, -time * 1.9, -time * 1.9 + Math.PI * 0.85);
  ctx.stroke();
}

new ResizeObserver(layout).observe(hero);
layout();
render(0);

let lastTime = performance.now() / 1000;
function frame(nowMs) {
  const now = nowMs / 1000;
  const elapsed = Math.max(0, Math.min(0.4, now - lastTime));
  lastTime = now;

  const steps = Math.max(1, Math.min(18, Math.round(elapsed * 60)));
  const subDt = elapsed / steps;
  for (let s = 0; s < steps; s++) step(subDt);

  render(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
