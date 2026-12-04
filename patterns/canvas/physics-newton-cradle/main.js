/**
 * Five-ball Newton's cradle transferring momentum with subtle motion blur.
 *
 * Each sphere integrates angular pendulum motion independently and resolves pairwise
 * 1D elastic collisions with high restitution, conserving linear momentum and kinetic
 * energy across the contact row. A pre-rendered chrome sphere sprite is blitted across
 * a ring buffer of sub-frame angular positions to render authentic velocity-weighted
 * motion blur and swept metallic arc streaks.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BALL_COUNT = 5; // number of suspended spheres in the cradle
const SWING_BALLS = 2; // spheres initially lifted on the left side
const RELEASE_ANGLE = -0.84; // initial release angle in radians
const GRAVITY = 2100; // gravitational acceleration in px/s^2
const RESTITUTION = 0.999; // elastic collision restitution coefficient
const BLUR_SAMPLES = 7; // motion-blur ghost samples stored per sphere
const WARMUP_SECONDS = 0.18; // initial phase offset so balls are in motion on frame 0
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const energyEl = document.querySelector('[data-energy]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1280;
let height = 720;
let centerX = 760;
let beamY = 170;
let plinthY = 585;
let wireLen = 280;
let ballR = 30;

// Per-ball state: angle theta (0 = hanging straight down), angular velocity omega.
const theta = new Float32Array(BALL_COUNT);
const omega = new Float32Array(BALL_COUNT);
const pivotX = new Float32Array(BALL_COUNT);
// Motion blur history ring buffer per ball.
const histTheta = Array.from({ length: BALL_COUNT }, () => new Float32Array(BLUR_SAMPLES));
let histHead = 0;

// Subtle kinetic impact pulse rings at contact seams.
const impacts = [];

// Pre-render brushed titanium/chrome sphere sprite once (zero per-frame gradient allocations).
let sphereSprite = null;
let bgGlow = null;

function buildSphereSprite(radius) {
  const pad = 8;
  const size = Math.ceil((radius + pad) * 2);
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const sctx = c.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;

  // Base metallic shading gradient.
  const base = sctx.createRadialGradient(
    cx - radius * 0.34,
    cy - radius * 0.36,
    radius * 0.08,
    cx,
    cy,
    radius
  );
  base.addColorStop(0.0, '#ffffff');
  base.addColorStop(0.22, '#dde2eb');
  base.addColorStop(0.55, '#6c7482');
  base.addColorStop(0.84, '#242833');
  base.addColorStop(1.0, '#12151c');

  sctx.save();
  sctx.beginPath();
  sctx.arc(cx, cy, radius, 0, Math.PI * 2);
  sctx.clip();

  sctx.fillStyle = base;
  sctx.fillRect(0, 0, size, size);

  // Subtle horizon studio reflection band.
  const band = sctx.createLinearGradient(cx, cy - radius, cx, cy + radius);
  band.addColorStop(0.0, 'rgba(255, 255, 255, 0.25)');
  band.addColorStop(0.46, 'rgba(255, 255, 255, 0.02)');
  band.addColorStop(0.54, 'rgba(10, 12, 18, 0.45)');
  band.addColorStop(0.85, 'rgba(212, 169, 106, 0.32)');
  band.addColorStop(1.0, 'rgba(212, 169, 106, 0.08)');
  sctx.fillStyle = band;
  sctx.fillRect(0, 0, size, size);

  // Crisp studio softbox highlight.
  sctx.fillStyle = 'rgba(255, 252, 245, 0.88)';
  sctx.beginPath();
  sctx.ellipse(cx - radius * 0.34, cy - radius * 0.34, radius * 0.2, radius * 0.12, -0.6, 0, Math.PI * 2);
  sctx.fill();

  // Rim stroke for crisp separation between contacting spheres.
  sctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
  sctx.lineWidth = 1.2;
  sctx.beginPath();
  sctx.arc(cx, cy, radius - 0.6, 0, Math.PI * 2);
  sctx.stroke();

  sctx.restore();
  return { canvas: c, half: size / 2 };
}

let targetEnergy = 0;

function computeEnergy() {
  let total = 0;
  for (let i = 0; i < BALL_COUNT; i++) {
    const potential = (GRAVITY / wireLen) * (1 - Math.cos(theta[i]));
    const kinetic = 0.5 * omega[i] * omega[i];
    total += potential + kinetic;
  }
  return total;
}

function resetCradle() {
  centerX = width >= 960 ? width * 0.59 : width * 0.5;
  beamY = height * 0.23;
  plinthY = height * 0.81;
  ballR = Math.max(22, Math.min(34, Math.min(width, height) * 0.044));
  wireLen = Math.min(plinthY - beamY - ballR * 2.5, height * 0.44);

  const halfSpan = ((BALL_COUNT - 1) * ballR * 2) * 0.5;
  for (let i = 0; i < BALL_COUNT; i++) {
    pivotX[i] = centerX - halfSpan + i * ballR * 2;
    theta[i] = i < SWING_BALLS ? RELEASE_ANGLE : 0;
    omega[i] = 0;
    for (let s = 0; s < BLUR_SAMPLES; s++) {
      histTheta[i][s] = theta[i];
    }
  }
  histHead = 0;
  impacts.length = 0;
  targetEnergy = computeEnergy();
  sphereSprite = buildSphereSprite(ballR);

  bgGlow = ctx.createRadialGradient(centerX, beamY + wireLen * 0.72, 10, centerX, beamY + wireLen * 0.72, Math.max(width, height) * 0.55);
  bgGlow.addColorStop(0, 'rgba(212, 169, 106, 0.13)');
  bgGlow.addColorStop(0.45, 'rgba(92, 108, 138, 0.06)');
  bgGlow.addColorStop(1, 'rgba(12, 13, 17, 0)');
}

function ballPos(i, ang) {
  return {
    x: pivotX[i] + Math.sin(ang) * wireLen,
    y: beamY + Math.cos(ang) * wireLen,
  };
}

// Interactive dragging on outer spheres.
const drag = { active: false, index: -1 };

hero.addEventListener('pointerdown', (e) => {
  const rect = hero.getBoundingClientRect();
  const mx = e.clientX - rect.left;
  const my = e.clientY - rect.top;
  let best = -1;
  let bestD = ballR * 2.1;
  for (let i = 0; i < BALL_COUNT; i++) {
    const pos = ballPos(i, theta[i]);
    const d = Math.hypot(mx - pos.x, my - pos.y);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  if (best >= 0) {
    drag.active = true;
    drag.index = best;
    omega[best] = 0;
  }
});

window.addEventListener('pointermove', (e) => {
  if (!drag.active) return;
  const rect = hero.getBoundingClientRect();
  const mx = e.clientX - rect.left;
  const my = e.clientY - rect.top;
  const idx = drag.index;
  const ang = Math.max(-1.05, Math.min(1.05, Math.atan2(mx - pivotX[idx], Math.max(20, my - beamY))));
  theta[idx] = ang;
  omega[idx] = 0;
});

window.addEventListener('pointerup', () => {
  if (drag.active) {
    drag.active = false;
    drag.index = -1;
    const e = computeEnergy();
    if (e > 0.2) targetEnergy = e;
  }
});

function stepPhysics(dt) {
  const gOverL = GRAVITY / wireLen;

  // Semi-implicit Euler angular integration.
  for (let i = 0; i < BALL_COUNT; i++) {
    if (drag.active && i === drag.index) continue;
    const alpha = -gOverL * Math.sin(theta[i]);
    omega[i] += alpha * dt;
    theta[i] += omega[i] * dt;
  }

  // Pairwise elastic collision resolution (multiple sweeps handle simultaneous multi-ball contact).
  const minDist = ballR * 2;
  for (let pass = 0; pass < 4; pass++) {
    for (let i = 0; i < BALL_COUNT - 1; i++) {
      const a = ballPos(i, theta[i]);
      const b = ballPos(i + 1, theta[i + 1]);
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);

      if (dist < minDist) {
        // Resolve overlap symmetrically in angular space.
        const overlap = (minDist - dist) / wireLen;
        theta[i] -= overlap * 0.5;
        theta[i + 1] += overlap * 0.5;

        // Elastic velocity exchange when approaching.
        const relV = omega[i] - omega[i + 1];
        if (relV > 0) {
          const avg = (omega[i] + omega[i + 1]) * 0.5;
          const halfDiff = relV * 0.5 * RESTITUTION;
          omega[i] = avg - halfDiff;
          omega[i + 1] = avg + halfDiff;

          if (relV > 0.65 && pass === 0) {
            impacts.push({
              x: (a.x + b.x) * 0.5,
              y: (a.y + b.y) * 0.5,
              life: 1.0,
              strength: Math.min(1, relV / 2.6),
            });
          }
        }
      }
    }
  }

  // Gentle energy maintenance so restitution losses never let the swing die out.
  if (!drag.active && targetEnergy > 0) {
    const curE = computeEnergy();
    if (curE > 0.05 && curE < targetEnergy * 0.995) {
      const boost = Math.min(1.004, Math.sqrt(targetEnergy / curE));
      for (let i = 0; i < BALL_COUNT; i++) {
        omega[i] *= boost;
      }
    }
  }

  // Update kinetic impact shock rings.
  for (let i = impacts.length - 1; i >= 0; i--) {
    impacts[i].life -= dt * 3.2;
    if (impacts[i].life <= 0) impacts.splice(i, 1);
  }
}

function recordHistory() {
  for (let i = 0; i < BALL_COUNT; i++) {
    histTheta[i][histHead] = theta[i];
  }
  histHead = (histHead + 1) % BLUR_SAMPLES;
}

function render() {
  ctx.clearRect(0, 0, width, height);

  // Subtle architectural studio spotlight backdrop.
  ctx.fillStyle = bgGlow;
  ctx.fillRect(0, 0, width, height);

  const frameHalfW = ballR * BALL_COUNT * 2.25;
  const leftPostX = centerX - frameHalfW;
  const rightPostX = centerX + frameHalfW;

  // Dark anodized studio plinth with subtle sheen.
  ctx.fillStyle = '#13151c';
  ctx.fillRect(leftPostX - 38, plinthY, frameHalfW * 2 + 76, 18);
  ctx.strokeStyle = 'rgba(212, 169, 106, 0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(leftPostX - 38, plinthY + 0.5);
  ctx.lineTo(rightPostX + 38, plinthY + 0.5);
  ctx.stroke();

  // Floor horizon line.
  ctx.strokeStyle = 'rgba(237, 234, 227, 0.08)';
  ctx.beginPath();
  ctx.moveTo(0, plinthY + 18);
  ctx.lineTo(width, plinthY + 18);
  ctx.stroke();

  // Sleek A-frame gantry uprights and horizontal machined crossbeam.
  ctx.strokeStyle = '#3b404d';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(leftPostX - 18, plinthY);
  ctx.lineTo(leftPostX + 12, beamY);
  ctx.moveTo(rightPostX + 18, plinthY);
  ctx.lineTo(rightPostX - 12, beamY);
  ctx.stroke();

  ctx.strokeStyle = '#6c7385';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(leftPostX - 16, plinthY);
  ctx.lineTo(leftPostX + 14, beamY);
  ctx.moveTo(rightPostX + 16, plinthY);
  ctx.lineTo(rightPostX - 14, beamY);
  ctx.stroke();

  // Top crossbeam with champagne-brass end caps.
  ctx.strokeStyle = '#2b2f3a';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(leftPostX + 6, beamY);
  ctx.lineTo(rightPostX - 6, beamY);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(212, 169, 106, 0.55)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(leftPostX + 8, beamY - 3.5);
  ctx.lineTo(rightPostX - 8, beamY - 3.5);
  ctx.stroke();

  // Faint arc reference track showing pendulum trajectory.
  ctx.save();
  ctx.setLineDash([3, 7]);
  ctx.strokeStyle = 'rgba(237, 234, 227, 0.08)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(pivotX[0], beamY, wireLen, Math.PI * 0.5, Math.PI * 0.5 + 0.96);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(pivotX[BALL_COUNT - 1], beamY, wireLen, Math.PI * 0.5 - 0.96, Math.PI * 0.5);
  ctx.stroke();
  ctx.restore();

  // Soft cast shadows on the plinth beneath each sphere.
  for (let i = 0; i < BALL_COUNT; i++) {
    const pos = ballPos(i, theta[i]);
    const elev = Math.max(0, plinthY - (pos.y + ballR));
    const factor = Math.max(0.18, 1 - elev / 240);
    ctx.fillStyle = `rgba(0, 0, 0, ${(0.52 * factor).toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(pos.x, plinthY + 5, ballR * (0.72 + (1 - factor) * 0.55), 5.5 * factor + 2, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Motion-blur ghost spheres and swept arc trails for moving balls.
  for (let i = 0; i < BALL_COUNT; i++) {
    const speed = Math.abs(omega[i]);
    if (speed < 0.08) continue;

    // Swept luminous metallic streak along the angular arc.
    const oldest = histTheta[i][histHead];
    const newest = theta[i];
    const a0 = Math.PI * 0.5 - oldest;
    const a1 = Math.PI * 0.5 - newest;
    const ccw = a1 < a0;
    ctx.strokeStyle = `rgba(212, 169, 106, ${Math.min(0.28, speed * 0.09).toFixed(3)})`;
    ctx.lineWidth = ballR * 1.15;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(pivotX[i], beamY, wireLen, a0, a1, ccw);
    ctx.stroke();

    // Multi-sample motion-blur ghost sprites from oldest to newest.
    for (let s = 0; s < BLUR_SAMPLES; s++) {
      const idx = (histHead + s) % BLUR_SAMPLES;
      const t = (s + 1) / (BLUR_SAMPLES + 1);
      const pos = ballPos(i, histTheta[i][idx]);
      ctx.globalAlpha = t * t * Math.min(0.32, speed * 0.14);
      ctx.drawImage(sphereSprite.canvas, pos.x - sphereSprite.half, pos.y - sphereSprite.half);
    }
    ctx.globalAlpha = 1;
  }

  // Suspension wires (braided steel dual-line feel) & brass pivot eyelets.
  for (let i = 0; i < BALL_COUNT; i++) {
    const pos = ballPos(i, theta[i]);
    ctx.strokeStyle = 'rgba(214, 218, 228, 0.52)';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(pivotX[i] - 2.5, beamY);
    ctx.lineTo(pos.x, pos.y - ballR * 0.92);
    ctx.moveTo(pivotX[i] + 2.5, beamY);
    ctx.lineTo(pos.x, pos.y - ballR * 0.92);
    ctx.stroke();

    ctx.fillStyle = '#d4a96a';
    ctx.beginPath();
    ctx.arc(pivotX[i], beamY, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Main sharp chrome spheres.
  for (let i = 0; i < BALL_COUNT; i++) {
    const pos = ballPos(i, theta[i]);
    ctx.drawImage(sphereSprite.canvas, pos.x - sphereSprite.half, pos.y - sphereSprite.half);
  }

  // Subtle kinetic shock rings at impact contact points.
  for (let i = 0; i < impacts.length; i++) {
    const imp = impacts[i];
    const progress = 1 - imp.life;
    const rad = 8 + progress * ballR * 1.65;
    ctx.strokeStyle = `rgba(212, 169, 106, ${(imp.life * 0.65 * imp.strength).toFixed(3)})`;
    ctx.lineWidth = 1.6 * imp.life;
    ctx.beginPath();
    ctx.arc(imp.x, imp.y, rad, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Live kinetic-vs-total energy percentage readout.
  let kinetic = 0;
  for (let i = 0; i < BALL_COUNT; i++) {
    kinetic += 0.5 * omega[i] * omega[i];
  }
  const pct = targetEnergy > 0 ? Math.min(100, Math.round((kinetic / targetEnergy) * 100)) : 0;
  energyEl.textContent = `${String(pct).padStart(3, '0')}%`;
}

function resize() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  resetCradle();

  // Warm up slightly so spheres are already sweeping with motion blur on frame 0.
  const subDt = 1 / 240;
  const warmSteps = Math.round(WARMUP_SECONDS / subDt);
  for (let s = 0; s < warmSteps; s++) {
    stepPhysics(subDt);
    if (s % 4 === 0) recordHistory();
  }
  render();
}

new ResizeObserver(resize).observe(hero);
resize();

let lastTime = performance.now();
let accum = 0;
const SUB_DT = 1 / 240;
let subCount = 0;

function frame(now) {
  const dt = Math.min(0.08, Math.max(0.008, (now - lastTime) / 1000));
  lastTime = now;
  accum += dt;
  let steps = 0;
  while (accum >= SUB_DT && steps < 20) {
    stepPhysics(SUB_DT);
    accum -= SUB_DT;
    steps++;
    subCount++;
    if (subCount % 4 === 0) recordHistory();
  }
  render();
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
