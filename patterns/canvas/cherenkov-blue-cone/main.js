/**
 * Cherenkov Blue Cone.
 *
 * A submerged research reactor pool transitions from a dim standby glow to a flaring
 * electric-blue Cherenkov shock cone and then to a stratified multi-shell stepped glow as
 * power climbs. Pre-baked offscreen bloom sprites keep rendering crisp and fast.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CYCLE_SECONDS = 6.2; // seconds per full dim -> bright cone -> stepped glow cycle
const CONE_HALF_ANGLE_DEG = 41.2; // optical shockwave half-angle in water (n = 1.333)
const PARTICLE_COUNT = 92; // relativistic particle streaks outrunning light in the pool
const POWER_STEPS_MW = [0.15, 2.4, 4.8]; // standby, bright cone flare, stepped high power
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const powerEl = document.querySelector('[data-power]');
const betaEl = document.querySelector('[data-beta]');
const stepEls = [...document.querySelectorAll('[data-step]')];

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let seed = 1337;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

// Pre-bake eerie cyan/blue bloom sprites once (zero per-frame gradient allocations).
function makeBloomSprite(size, stops) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const gctx = c.getContext('2d');
  const half = size * 0.5;
  const grad = gctx.createRadialGradient(half, half, 0, half, half, half);
  stops.forEach(([pos, color]) => grad.addColorStop(pos, color));
  gctx.fillStyle = grad;
  gctx.fillRect(0, 0, size, size);
  return c;
}

const coreBloom = makeBloomSprite(256, [
  [0, 'rgba(225, 252, 255, 1)'],
  [0.2, 'rgba(72, 224, 255, 0.85)'],
  [0.52, 'rgba(14, 118, 255, 0.36)'],
  [1, 'rgba(4, 38, 120, 0)'],
]);

const deepCyanBloom = makeBloomSprite(256, [
  [0, 'rgba(40, 210, 255, 0.72)'],
  [0.45, 'rgba(10, 96, 220, 0.28)'],
  [1, 'rgba(2, 22, 70, 0)'],
]);

const sparkSprite = makeBloomSprite(64, [
  [0, 'rgba(235, 254, 255, 1)'],
  [0.35, 'rgba(56, 214, 255, 0.55)'],
  [1, 'rgba(12, 110, 255, 0)'],
]);

// Pre-generate relativistic particle streaks emanating inside the Cherenkov cone.
const particles = Array.from({ length: PARTICLE_COUNT }, () => ({
  angleNorm: (rand() - 0.5) * 1.92, // normalized across cone width
  phase: rand(),
  speed: 0.42 + rand() * 0.65,
  len: 14 + rand() * 34,
  r: 1.0 + rand() * 1.6,
}));

// Pre-generate fuel rod positions inside the submerged reactor core lattice.
const fuelRods = [];
for (let row = 0; row < 3; row++) {
  for (let col = -4; col <= 4; col++) {
    fuelRods.push({ col, row, shimmer: rand() * Math.PI * 2 });
  }
}

let width = 1280;
let height = 720;
let dpr = 1;
let startSec = null;
let lastActiveStep = -1;

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function smoothstep(a, b, x) {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}

function resize() {
  const rect = canvas.getBoundingClientRect();
  width = Math.max(1, rect.width || window.innerWidth);
  height = Math.max(1, rect.height || window.innerHeight);
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function drawFrame(nowSec) {
  if (startSec === null) startSec = nowSec;
  const elapsed = reduced ? 1.65 : (nowSec - startSec) % CYCLE_SECONDS;

  // Stage progression across the 6.2s loop:
  // 0.0 - 0.75s: Step 0 — Dim standby pool (0.15 MW, quiet blue core glow)
  // 0.75 - 2.45s: Step 1 — Bright Cherenkov cone flare (2.40 MW, vivid cone & particle rays)
  // 2.45 - 5.10s: Step 2 — Stepped glow (4.80 MW, stratified harmonic cone shells & pulsing bloom)
  // 5.10 - 6.20s: Smooth decay back to dim standby
  let coneIntensity = 0.08;
  let steppedMode = 0;
  let powerMW = POWER_STEPS_MW[0];
  let activeStep = 0;

  if (elapsed < 0.75) {
    const k = smoothstep(0.0, 0.75, elapsed) * 0.12;
    coneIntensity = 0.08 + k;
    powerMW = POWER_STEPS_MW[0] + k * 0.4;
    activeStep = 0;
  } else if (elapsed < 2.45) {
    const ramp = smoothstep(0.75, 1.3, elapsed);
    coneIntensity = 0.2 + 0.62 * ramp;
    powerMW = POWER_STEPS_MW[0] + (POWER_STEPS_MW[1] - POWER_STEPS_MW[0]) * ramp;
    activeStep = 1;
  } else if (elapsed < 5.1) {
    const stepRamp = smoothstep(2.45, 2.85, elapsed);
    const pulse = reduced ? 0 : Math.sin((elapsed - 2.45) * 4.8) * 0.07;
    coneIntensity = 0.82 + 0.18 * stepRamp + pulse;
    steppedMode = stepRamp;
    powerMW = POWER_STEPS_MW[1] + (POWER_STEPS_MW[2] - POWER_STEPS_MW[1]) * stepRamp;
    activeStep = 2;
  } else {
    const down = smoothstep(5.1, 6.1, elapsed);
    coneIntensity = 1.0 - 0.92 * down;
    steppedMode = 1.0 - down;
    powerMW = POWER_STEPS_MW[2] - (POWER_STEPS_MW[2] - POWER_STEPS_MW[0]) * down;
    activeStep = down > 0.6 ? 0 : 2;
  }

  // Update telemetry readouts.
  powerEl.textContent = `${powerMW.toFixed(2)} MW`;
  const beta = 0.78 + 0.21 * clamp(coneIntensity, 0, 1);
  betaEl.textContent = `β = ${beta.toFixed(2)}c`;
  if (activeStep !== lastActiveStep) {
    stepEls.forEach((el, idx) => el.classList.toggle('active', idx === activeStep));
    lastActiveStep = activeStep;
  }

  ctx.clearRect(0, 0, width, height);

  // Reactor pool geometry on the right 58% of the viewport, clear of copy column.
  const isCompact = width < 820;
  const cx = isCompact ? width * 0.5 : width * 0.68;
  const poolW = Math.min(width * (isCompact ? 0.88 : 0.54), height * 0.98);
  const poolLeft = cx - poolW * 0.5;
  const poolRight = cx + poolW * 0.5;
  const waterTop = isCompact ? height * 0.34 : height * 0.1;
  const poolBot = height * 0.92;
  const coreY = poolBot - (poolBot - waterTop) * 0.15;
  const coneH = coreY - waterTop;
  const halfAngleRad = (CONE_HALF_ANGLE_DEG * Math.PI) / 180;
  const coneTopHalfW = Math.min(poolW * 0.48, Math.tan(halfAngleRad) * coneH * 0.78);
  const coreHalfW = poolW * 0.16;

  // Pool interior deep-cyan water body.
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(poolLeft, waterTop - 14, poolW, poolBot - waterTop + 26, 12);
  ctx.clip();

  const waterGrad = ctx.createLinearGradient(cx, waterTop, cx, poolBot);
  waterGrad.addColorStop(0, `rgba(6, ${Math.round(32 + coneIntensity * 48)}, ${Math.round(68 + coneIntensity * 75)}, 0.92)`);
  waterGrad.addColorStop(0.55, `rgba(3, ${Math.round(22 + coneIntensity * 38)}, ${Math.round(52 + coneIntensity * 62)}, 0.96)`);
  waterGrad.addColorStop(1, '#020b1a');
  ctx.fillStyle = waterGrad;
  ctx.fillRect(poolLeft, waterTop, poolW, poolBot - waterTop + 14);

  // Submerged structural pool wall ribs for scale and depth.
  ctx.strokeStyle = 'rgba(72, 162, 218, 0.11)';
  ctx.lineWidth = 1;
  for (let r = 1; r <= 5; r++) {
    const ry = waterTop + ((poolBot - waterTop) * r) / 6;
    ctx.beginPath();
    ctx.moveTo(poolLeft, ry);
    ctx.lineTo(poolRight, ry);
    ctx.stroke();
  }

  // Wide ambient deep-cyan bloom filling the pool water.
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const ambientR = poolW * (0.42 + coneIntensity * 0.48);
  ctx.globalAlpha = 0.28 + coneIntensity * 0.65;
  ctx.drawImage(deepCyanBloom, cx - ambientR, coreY - ambientR * 1.15, ambientR * 2, ambientR * 1.9);
  ctx.restore();

  // --- The Cherenkov Blue Cone ---
  ctx.save();
  ctx.globalCompositeOperation = 'screen';

  // Outer diffuse cyan cone.
  const outerGrad = ctx.createLinearGradient(cx, coreY, cx, waterTop);
  outerGrad.addColorStop(0, `rgba(80, 232, 255, ${(0.18 + 0.72 * coneIntensity).toFixed(3)})`);
  outerGrad.addColorStop(0.45, `rgba(18, 148, 255, ${(0.06 + 0.44 * coneIntensity).toFixed(3)})`);
  outerGrad.addColorStop(1, `rgba(8, 86, 220, ${(0.02 + 0.14 * coneIntensity).toFixed(3)})`);
  ctx.fillStyle = outerGrad;
  ctx.beginPath();
  ctx.moveTo(cx - coreHalfW, coreY);
  ctx.lineTo(cx - coneTopHalfW * (0.85 + 0.22 * coneIntensity), waterTop);
  ctx.lineTo(cx + coneTopHalfW * (0.85 + 0.22 * coneIntensity), waterTop);
  ctx.lineTo(cx + coreHalfW, coreY);
  ctx.closePath();
  ctx.fill();

  // Inner bright electric-blue shock cone.
  if (coneIntensity > 0.14) {
    const innerScale = 0.56 + 0.16 * steppedMode;
    const innerGrad = ctx.createLinearGradient(cx, coreY, cx, waterTop);
    innerGrad.addColorStop(0, `rgba(220, 252, 255, ${(0.88 * coneIntensity).toFixed(3)})`);
    innerGrad.addColorStop(0.35, `rgba(56, 218, 255, ${(0.58 * coneIntensity).toFixed(3)})`);
    innerGrad.addColorStop(0.85, `rgba(18, 126, 255, ${(0.22 * coneIntensity).toFixed(3)})`);
    innerGrad.addColorStop(1, 'rgba(18, 126, 255, 0)');
    ctx.fillStyle = innerGrad;
    ctx.beginPath();
    ctx.moveTo(cx - coreHalfW * 0.65, coreY);
    ctx.lineTo(cx - coneTopHalfW * innerScale, waterTop);
    ctx.lineTo(cx + coneTopHalfW * innerScale, waterTop);
    ctx.lineTo(cx + coreHalfW * 0.65, coreY);
    ctx.closePath();
    ctx.fill();

    // Crisp Mach-cone boundary rays at ±41.2°.
    const edgeAlpha = clamp((coneIntensity - 0.15) * 0.95, 0, 0.85);
    ctx.strokeStyle = `rgba(130, 240, 255, ${edgeAlpha.toFixed(3)})`;
    ctx.lineWidth = 2 + steppedMode * 1.4;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx + side * coreHalfW * 0.78, coreY);
      ctx.lineTo(cx + side * coneTopHalfW * (0.86 + 0.14 * steppedMode), waterTop);
      ctx.stroke();
    }
  }

  // Stepped-glow harmonic wavefront shells (prominent in Step 2: stepped glow).
  if (steppedMode > 0.04) {
    const shellCount = 5;
    for (let s = 0; s < shellCount; s++) {
      const flow = reduced ? s / shellCount : ((s / shellCount) + nowSec * 0.34) % 1;
      const sy = coreY - flow * coneH * 0.92;
      const wAtY = coreHalfW + (coneTopHalfW - coreHalfW) * flow;
      const shellAlpha = Math.sin(flow * Math.PI) * steppedMode * 0.72;
      if (shellAlpha < 0.03) continue;

      // Glowing stepped-power horizontal arc across the cone.
      ctx.strokeStyle = `rgba(162, 248, 255, ${shellAlpha.toFixed(3)})`;
      ctx.lineWidth = 2.6 + (1 - flow) * 2.4;
      ctx.beginPath();
      ctx.ellipse(cx, sy, wAtY * 0.96, wAtY * 0.13, 0, Math.PI, Math.PI * 2);
      ctx.stroke();

      // Soft stepped band fill below each arc.
      ctx.fillStyle = `rgba(52, 214, 255, ${(shellAlpha * 0.24).toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(cx, sy, wAtY * 0.96, wAtY * 0.13, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Additional outer stepped cone flank rays at high power.
    ctx.strokeStyle = `rgba(74, 214, 255, ${(0.42 * steppedMode).toFixed(3)})`;
    ctx.lineWidth = 1.5;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx + side * coreHalfW * 1.05, coreY);
      ctx.lineTo(cx + side * coneTopHalfW * 1.15, waterTop);
      ctx.stroke();
    }
  }

  // Relativistic particle streaks outrunning light inside the cone.
  for (let i = 0; i < particles.length; i++) {
    const p = particles[i];
    const u = (p.phase + nowSec * p.speed * (0.45 + 0.95 * coneIntensity)) % 1;
    const py = coreY - u * coneH * 0.96;
    const spread = coreHalfW * 0.75 + (coneTopHalfW - coreHalfW * 0.75) * u;
    const px = cx + p.angleNorm * spread * 0.52;
    const dx = p.angleNorm * (coneTopHalfW - coreHalfW * 0.75) * 0.52;
    const dy = -coneH;
    const norm = Math.hypot(dx, dy) || 1;
    const vx = dx / norm;
    const vy = dy / norm;

    const fade = Math.sin(u * Math.PI) * (0.18 + 0.85 * coneIntensity);
    if (fade < 0.05) continue;

    ctx.strokeStyle = `rgba(185, 248, 255, ${fade.toFixed(3)})`;
    ctx.lineWidth = p.r;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px - vx * p.len * (0.5 + 0.8 * coneIntensity), py - vy * p.len * (0.5 + 0.8 * coneIntensity));
    ctx.stroke();

    const sr = p.r * 4.2;
    ctx.globalAlpha = fade * 0.85;
    ctx.drawImage(sparkSprite, px - sr, py - sr, sr * 2, sr * 2);
  }
  ctx.globalAlpha = 1;
  ctx.restore(); // end screen compositing for cone

  // Vertical control-rod guide tubes descending into the reactor core.
  ctx.save();
  ctx.strokeStyle = 'rgba(110, 178, 224, 0.24)';
  ctx.lineWidth = 2;
  for (let t = -2; t <= 2; t++) {
    const tx = cx + t * coreHalfW * 0.36;
    ctx.beginPath();
    ctx.moveTo(tx, waterTop - 12);
    ctx.lineTo(tx, coreY - 8);
    ctx.stroke();
  }
  ctx.restore();

  // Submerged Reactor Core Assembly Lattice.
  const coreH = (poolBot - waterTop) * 0.12;
  const coreX = cx - coreHalfW;
  const coreTop = coreY - coreH * 0.35;

  // Core housing pedestal.
  ctx.fillStyle = '#07172b';
  ctx.strokeStyle = `rgba(92, 224, 255, ${(0.35 + 0.55 * coneIntensity).toFixed(3)})`;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.roundRect(coreX - 8, coreTop, coreHalfW * 2 + 16, coreH, 6);
  ctx.fill();
  ctx.stroke();

  // Glowing individual fuel rod tips.
  const rodW = (coreHalfW * 1.72) / 9;
  for (let i = 0; i < fuelRods.length; i++) {
    const rod = fuelRods[i];
    const rx = cx + rod.col * rodW * 1.05;
    const ry = coreTop + 8 + rod.row * (coreH * 0.27);
    const flicker = reduced ? 1 : 0.9 + 0.1 * Math.sin(nowSec * 6 + rod.shimmer);
    const bright = clamp((0.28 + 0.72 * coneIntensity) * flicker, 0, 1);
    ctx.fillStyle = `rgba(${Math.round(80 + 175 * bright)}, ${Math.round(205 + 50 * bright)}, 255, ${bright.toFixed(3)})`;
    ctx.beginPath();
    ctx.roundRect(rx - rodW * 0.34, ry, rodW * 0.68, coreH * 0.2, 2);
    ctx.fill();
  }

  // Intense eerie Cherenkov bloom right over the core.
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const bloomR = coreHalfW * (1.25 + coneIntensity * 1.65 + steppedMode * 0.45);
  ctx.globalAlpha = 0.36 + coneIntensity * 0.64;
  ctx.drawImage(coreBloom, cx - bloomR, coreY - bloomR * 0.82, bloomR * 2, bloomR * 1.65);
  ctx.restore();

  // Water surface bright cyan caustic reflection line.
  ctx.save();
  ctx.strokeStyle = `rgba(140, 242, 255, ${(0.32 + 0.58 * coneIntensity).toFixed(3)})`;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  for (let i = 0; i <= 28; i++) {
    const u = i / 28;
    const wx = poolLeft + u * poolW;
    const wy = waterTop + (reduced ? 0 : Math.sin(u * 12 + nowSec * 2.6) * 2.2);
    if (i === 0) ctx.moveTo(wx, wy);
    else ctx.lineTo(wx, wy);
  }
  ctx.stroke();
  ctx.restore();

  ctx.restore(); // end pool clip

  // Outer pool containment frame.
  ctx.save();
  ctx.strokeStyle = `rgba(88, 198, 245, ${(0.24 + 0.32 * coneIntensity).toFixed(3)})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(poolLeft, waterTop - 14, poolW, poolBot - waterTop + 26, 12);
  ctx.stroke();
  ctx.restore();
}

window.addEventListener('resize', () => {
  resize();
  drawFrame(performance.now() / 1000);
});

resize();
drawFrame(performance.now() / 1000);

function tick(nowMs) {
  drawFrame(nowMs / 1000);
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
