/**
 * Smoke rings drifting upward.
 *
 * Toroidal vortex rings emit periodically from a brass studio nozzle and rise through a
 * side-lit shaft of air. Each ring is rendered as depth-sorted pre-rendered cloud puff sprites
 * rolling around a tilted elliptical path so there are zero gradient allocations per frame.
 */

// --- Tunables ---------------------------------------------------------------------------------
const EMIT_INTERVAL = 1.05; // seconds between pulsed smoke rings
const RISE_SPEED = 112; // upward drift speed at emission in px/s
const EXPAND_RATE = 46; // horizontal radius expansion per second in px/s
const PUFFS_PER_RING = 34; // soft smoke sprites distributed around each torus
const RING_LIFETIME = 5.4; // seconds before a ring fully diffuses
const WOBBLE_AMOUNT = 9; // Kelvin-Helmholtz radial ripple amplitude in px
const SUBSTEP = 1 / 60; // fixed wall-clock integration step
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const ringsEl = document.querySelector('[data-rings]');
const riseEl = document.querySelector('[data-rise]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let emitterX = 0;
let emitterY = 0;
let beamGrad = null;
let bgGrad = null;

// Pre-rendered light and shadow smoke puff sprites (built once at module startup).
function makePuffSprite(innerColor, midColor) {
  const c = document.createElement('canvas');
  c.width = 96;
  c.height = 96;
  const pctx = c.getContext('2d');
  const g = pctx.createRadialGradient(48, 48, 4, 48, 48, 46);
  g.addColorStop(0, innerColor);
  g.addColorStop(0.42, midColor);
  g.addColorStop(1, 'rgba(180, 198, 218, 0)');
  pctx.fillStyle = g;
  pctx.fillRect(0, 0, 96, 96);
  return c;
}

const litPuff = makePuffSprite('rgba(242, 240, 234, 0.42)', 'rgba(188, 206, 224, 0.16)');
const dimPuff = makePuffSprite('rgba(148, 166, 188, 0.30)', 'rgba(98, 114, 134, 0.11)');

const rings = [];
const motes = Array.from({ length: 38 }, (_, i) => ({
  u: ((i * 73) % 100) / 100,
  v: ((i * 41) % 100) / 100,
  r: 0.9 + (i % 3) * 0.55,
  speed: 14 + (i % 5) * 6,
  phase: i * 1.3,
}));

// Reusable buffer for sorting puffs back-to-front without per-frame allocations.
const puffOrder = Array.from({ length: PUFFS_PER_RING }, () => ({
  x: 0,
  y: 0,
  z: 0,
  size: 0,
  alpha: 0,
  lit: true,
}));

let simTime = 0;
let emitTimer = 0;
let accumulator = 0;
let lastFrameMs = 0;
let ringCounter = 0;

function spawnRing(x, y, initialAge = 0) {
  ringCounter++;
  const sign = ringCounter % 2 === 0 ? 1 : -1;
  const ring = {
    x,
    y,
    baseX: x,
    vx: sign * (6 + (ringCounter % 3) * 4),
    vy: -RISE_SPEED,
    radius: 34,
    tilt: 0.32 + (ringCounter % 4) * 0.035,
    rollAngle: sign * (0.04 + (ringCounter % 3) * 0.03),
    age: 0,
    maxAge: RING_LIFETIME,
    phase: ringCounter * 1.7,
    harmonics: 3 + (ringCounter % 3),
  };

  if (initialAge > 0) {
    const steps = Math.floor(initialAge / SUBSTEP);
    for (let s = 0; s < steps; s++) advanceRing(ring, SUBSTEP);
  }
  rings.push(ring);
}

function advanceRing(r, dt) {
  r.age += dt;
  const life = r.age / r.maxAge;
  const speedScale = 1 - life * 0.42;
  r.y += r.vy * speedScale * dt;
  r.x = r.baseX + Math.sin(r.age * 1.15 + r.phase) * (18 + life * 34) + r.vx * r.age * 0.4;
  r.radius += EXPAND_RATE * (1 - life * 0.35) * dt;
  r.rollAngle += Math.sin(r.age * 0.9 + r.phase) * 0.055 * dt;
}

function warmStart() {
  rings.length = 0;
  ringCounter = 0;
  emitTimer = 0.25;
  // Seed 5 rings staggered cleanly from the nozzle upward into the light shaft.
  for (let i = 4; i >= 0; i--) {
    spawnRing(emitterX, emitterY - 12, i * EMIT_INTERVAL + 0.18);
  }
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  emitterX = width >= 880 ? width * 0.64 : width * 0.5;
  emitterY = Math.round(height * 0.89);

  bgGrad = ctx.createRadialGradient(emitterX, height * 0.48, 20, emitterX, height * 0.48, Math.max(width, height) * 0.72);
  bgGrad.addColorStop(0, '#161c28');
  bgGrad.addColorStop(0.52, '#0d1017');
  bgGrad.addColorStop(1, '#08090d');

  beamGrad = ctx.createLinearGradient(emitterX - 240, 0, emitterX + 240, 0);
  beamGrad.addColorStop(0, 'rgba(184, 206, 232, 0)');
  beamGrad.addColorStop(0.42, 'rgba(184, 206, 232, 0.045)');
  beamGrad.addColorStop(0.58, 'rgba(220, 232, 245, 0.075)');
  beamGrad.addColorStop(1, 'rgba(184, 206, 232, 0)');

  warmStart();
}

function stepPhysics(dt) {
  simTime += dt;
  emitTimer += dt;
  if (emitTimer >= EMIT_INTERVAL) {
    emitTimer -= EMIT_INTERVAL;
    spawnRing(emitterX, emitterY - 12, 0);
  }

  for (let i = rings.length - 1; i >= 0; i--) {
    advanceRing(rings[i], dt);
    if (rings[i].age >= rings[i].maxAge || rings[i].y < -120) {
      rings.splice(i, 1);
    }
  }

  for (let i = 0; i < motes.length; i++) {
    motes[i].v -= (motes[i].speed / Math.max(400, height)) * dt;
    if (motes[i].v < 0) motes[i].v += 1;
  }
}

function drawRing(r) {
  const life = Math.min(1, r.age / r.maxAge);
  const fadeIn = Math.min(1, r.age / 0.25);
  const fadeOut = Math.pow(Math.max(0, 1 - life), 1.25);
  const ringAlpha = fadeIn * fadeOut;
  if (ringAlpha <= 0.01) return;

  const rx = r.radius;
  const ry = rx * r.tilt;
  const cosR = Math.cos(r.rollAngle);
  const sinR = Math.sin(r.rollAngle);
  const puffBase = 34 + life * 68;
  const wobble = WOBBLE_AMOUNT * (0.35 + life * 1.5);

  for (let i = 0; i < PUFFS_PER_RING; i++) {
    const theta = (i / PUFFS_PER_RING) * Math.PI * 2 + r.age * 0.28;
    const ripple = Math.sin(theta * r.harmonics + r.phase + r.age * 1.9) * wobble;
    const rollPulse = Math.cos(r.age * 3.8 + i * 0.9) * (3 + life * 6);
    const localX = Math.cos(theta) * (rx + ripple);
    const localY = Math.sin(theta) * (ry + ripple * 0.4) + rollPulse;

    const p = puffOrder[i];
    p.x = r.x + localX * cosR - localY * sinR;
    p.y = r.y + localX * sinR + localY * cosR;
    p.z = Math.sin(theta); // >0 front rim, <0 rear rim
    p.size = puffBase * (0.86 + 0.22 * p.z + 0.14 * Math.sin(theta * 2 + r.phase));
    // Side lighting from upper-right gives strong chiaroscuro dimensionality.
    const lightBias = 0.55 + 0.35 * Math.cos(theta - 0.8) + 0.2 * p.z;
    p.alpha = ringAlpha * Math.max(0.22, Math.min(1, lightBias));
    p.lit = p.z > -0.15;
  }

  // Sort back-to-front so foreground vortex curl overlaps the far rim cleanly.
  puffOrder.sort((a, b) => a.z - b.z);

  for (let i = 0; i < PUFFS_PER_RING; i++) {
    const p = puffOrder[i];
    ctx.globalAlpha = p.alpha;
    const sprite = p.lit ? litPuff : dimPuff;
    ctx.drawImage(sprite, p.x - p.size * 0.5, p.y - p.size * 0.5, p.size, p.size);
  }

  // Delicate luminous vortex core filament on crisp young rings.
  if (life < 0.65) {
    ctx.save();
    ctx.translate(r.x, r.y);
    ctx.rotate(r.rollAngle);
    ctx.globalAlpha = (0.65 - life) * 0.42 * fadeIn;
    ctx.strokeStyle = '#e7eef6';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

function drawEmitter() {
  const pulse = Math.max(0, 1 - emitTimer / 0.28);

  // Subtle brass & obsidian aperture pedestal at the base of the air shaft.
  ctx.save();
  ctx.fillStyle = '#151820';
  ctx.beginPath();
  ctx.roundRect(emitterX - 46, emitterY + 2, 92, 26, 6);
  ctx.fill();
  ctx.strokeStyle = 'rgba(218, 198, 168, 0.28)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Machined brass rim ellipse.
  ctx.fillStyle = '#07080c';
  ctx.beginPath();
  ctx.ellipse(emitterX, emitterY + 2, 34, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = `rgba(214, 184, 138, ${(0.45 + pulse * 0.45).toFixed(2)})`;
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // Brief vapor puff inside the aperture on emission beat.
  if (pulse > 0.02) {
    ctx.globalAlpha = pulse * 0.55;
    const s = 54 + (1 - pulse) * 36;
    ctx.drawImage(litPuff, emitterX - s * 0.5, emitterY - s * 0.45, s, s * 0.7);
  }
  ctx.restore();
}

function render() {
  ctx.globalAlpha = 1;
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // Volumetric studio side-light shaft illuminating the rising column.
  ctx.fillStyle = beamGrad;
  ctx.fillRect(emitterX - 240, 0, 480, height);

  // Floating dust motes drifting upward inside the light beam.
  for (let i = 0; i < motes.length; i++) {
    const m = motes[i];
    const mx = emitterX + (m.u - 0.5) * 420 + Math.sin(simTime * 0.9 + m.phase) * 14;
    const my = m.v * height;
    const a = 0.08 + 0.14 * Math.sin(simTime * 1.8 + m.phase);
    ctx.fillStyle = `rgba(220, 232, 245, ${Math.max(0.03, a).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(mx, my, m.r, 0, Math.PI * 2);
    ctx.fill();
  }

  drawEmitter();

  for (let i = 0; i < rings.length; i++) {
    drawRing(rings[i]);
  }
  ctx.globalAlpha = 1;

  ringsEl.textContent = String(rings.length).padStart(2, '0');
  riseEl.textContent = `${RISE_SPEED} px/s`;
}

canvas.addEventListener('click', (e) => {
  const rect = canvas.getBoundingClientRect();
  const px = e.clientX - rect.left;
  const py = e.clientY - rect.top;
  spawnRing(px, py, 0);
});

new ResizeObserver(layout).observe(hero);
layout();
render();

function frame(nowMs) {
  if (!lastFrameMs) lastFrameMs = nowMs;
  const dt = Math.min(0.3, Math.max(0, (nowMs - lastFrameMs) / 1000));
  lastFrameMs = nowMs;

  accumulator += dt;
  let steps = 0;
  while (accumulator >= SUBSTEP && steps < 20) {
    stepPhysics(SUBSTEP);
    accumulator -= SUBSTEP;
    steps++;
  }
  render();
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
