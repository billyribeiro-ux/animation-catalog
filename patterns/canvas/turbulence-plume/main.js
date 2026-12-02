/**
 * Turbulent smoke plume driven by a 2D curl-noise velocity field and thermal buoyancy.
 *
 * Smoke puffs are pre-baked onto three organic offscreen sprites so the frame loop blits
 * them with drawImage and zero per-frame gradient allocations. Fixed-step wall-clock
 * integration keeps eddies billowing cleanly even at low software-rendering frame rates.
 */

// --- Tunables ---------------------------------------------------------------------------------
const MAX_PUFFS = 380; // pooled smoke puffs alive at once
const EMIT_RATE = 78; // new puffs emitted per second from the vent
const BUOYANCY = 185; // upward rise speed in px/s
const CURL_SCALE = 0.0034; // spatial frequency of the turbulent eddies
const CURL_STRENGTH = 145; // sideways velocity imparted by turbulence
const CROSSWIND = -24; // gentle ambient drift in px/s
const VENT_X = 0.68; // horizontal origin as a fraction of viewport width
const WARMUP_SECONDS = 3.2; // pre-simulated seconds so the plume fills the frame on load
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1280;
let height = 720;
let simTime = 0;
let emitCarry = 0;

// Deterministic PRNG for repeatable organic textures and initial plume seeding.
let rngState = 1337;
function rand() {
  rngState = (rngState * 16807) % 2147483647;
  return (rngState - 1) / 2147483646;
}

// Smooth 2D value noise and finite-difference curl for divergence-free smoke eddies.
const PERM = new Uint8Array(512);
for (let i = 0; i < 256; i++) PERM[i] = i;
for (let i = 255; i > 0; i--) {
  const j = Math.floor(rand() * (i + 1));
  const tmp = PERM[i];
  PERM[i] = PERM[j];
  PERM[j] = tmp;
}
for (let i = 0; i < 256; i++) PERM[i + 256] = PERM[i];

function hash2(ix, iy) {
  return PERM[(PERM[ix & 255] + (iy & 255)) & 255] / 255;
}

function noise2(x, y) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy);
  const b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1);
  const d = hash2(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function fbm(x, y) {
  return noise2(x, y) * 0.65 + noise2(x * 2.15 + 17.3, y * 2.15 - 9.4) * 0.35;
}

// Pre-bake three distinct multi-lobed ink-smoke sprites (charcoal core, warm soot, ash wisp).
function makePuffSprite(rgb, lobes, soft) {
  const size = 128;
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const octx = off.getContext('2d');
  const cx = size * 0.5;
  const cy = size * 0.5;

  for (let i = 0; i < lobes; i++) {
    const angle = (i / lobes) * Math.PI * 2 + rand() * 0.9;
    const dist = i === 0 ? 0 : (0.12 + rand() * 0.14) * size;
    const lx = cx + Math.cos(angle) * dist;
    const ly = cy + Math.sin(angle) * dist;
    const r = (i === 0 ? 0.42 : 0.28 + rand() * 0.14) * size;
    const g = octx.createRadialGradient(lx, ly, 0, lx, ly, r);
    g.addColorStop(0, `rgba(${rgb}, ${soft})`);
    g.addColorStop(0.42, `rgba(${rgb}, ${soft * 0.52})`);
    g.addColorStop(0.76, `rgba(${rgb}, ${soft * 0.14})`);
    g.addColorStop(1, `rgba(${rgb}, 0)`);
    octx.fillStyle = g;
    octx.beginPath();
    octx.arc(lx, ly, r, 0, Math.PI * 2);
    octx.fill();
  }
  return off;
}

const SPRITES = [
  makePuffSprite('22, 19, 17', 5, 0.36), // dense charcoal soot
  makePuffSprite('54, 46, 39', 6, 0.28), // warm umber mid-smoke
  makePuffSprite('120, 108, 95', 5, 0.22), // airy pale ash
];

// Pre-allocated particle pool to avoid frame-loop allocations.
const puffs = Array.from({ length: MAX_PUFFS }, () => ({
  alive: false,
  x: 0,
  y: 0,
  vx: 0,
  vy: 0,
  age: 0,
  life: 1,
  size0: 24,
  size1: 120,
  rot: 0,
  vrot: 0,
  sprite: 0,
  alpha: 0.7,
}));
let cursor = 0;

function spawnPuff() {
  const p = puffs[cursor];
  cursor = (cursor + 1) % MAX_PUFFS;
  const ventX = width * VENT_X;
  const ventY = height * 0.96;
  p.alive = true;
  p.x = ventX + (rand() - 0.5) * 34;
  p.y = ventY + (rand() - 0.5) * 14;
  p.vx = (rand() - 0.5) * 28;
  p.vy = -(BUOYANCY * (0.78 + rand() * 0.42));
  p.age = 0;
  p.life = 3.2 + rand() * 2.1;
  p.size0 = 32 + rand() * 26;
  p.size1 = 155 + rand() * 145;
  p.rot = rand() * Math.PI * 2;
  p.vrot = (rand() - 0.5) * 0.95;
  p.sprite = rand() < 0.44 ? 0 : rand() < 0.8 ? 1 : 2;
  p.alpha = 0.55 + rand() * 0.35;
}

function step(dt) {
  simTime += dt;
  emitCarry += EMIT_RATE * dt;
  while (emitCarry >= 1) {
    spawnPuff();
    emitCarry -= 1;
  }

  const eps = 0.08;
  const tFlow = simTime * 0.42;

  for (let i = 0; i < MAX_PUFFS; i++) {
    const p = puffs[i];
    if (!p.alive) continue;
    p.age += dt;
    if (p.age >= p.life) {
      p.alive = false;
      continue;
    }

    const u = p.age / p.life;
    const nx = p.x * CURL_SCALE;
    const ny = p.y * CURL_SCALE + tFlow;
    // Finite-difference curl of scalar fbm streamfunction
    const dndy = (fbm(nx, ny + eps) - fbm(nx, ny - eps)) / (2 * eps);
    const dndx = (fbm(nx + eps, ny) - fbm(nx - eps, ny)) / (2 * eps);

    // Turbulence grows stronger as the plume rises away from the vent
    const spread = 0.35 + u * 1.45;
    const targetVx = dndy * CURL_STRENGTH * spread + CROSSWIND * (0.4 + u * 1.1);
    const targetVy = -BUOYANCY * (1.05 - u * 0.48) - dndx * CURL_STRENGTH * 0.55 * spread;

    const blend = Math.min(1, dt * 3.4);
    p.vx += (targetVx - p.vx) * blend;
    p.vy += (targetVy - p.vy) * blend;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.rot += p.vrot * dt * (1.15 - u * 0.5);
  }
}

function draw() {
  ctx.clearRect(0, 0, width, height);

  // Subtle kiln hearth lip at the vent base
  const ventX = width * VENT_X;
  const ventY = height * 0.965;
  ctx.save();
  ctx.fillStyle = 'rgba(24, 22, 19, 0.14)';
  ctx.beginPath();
  ctx.ellipse(ventX, ventY + 6, 48, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#9f4b23';
  ctx.globalAlpha = 0.42;
  ctx.beginPath();
  ctx.ellipse(ventX, ventY + 4, 22, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Draw oldest puffs behind youngest so fresh dense core rides cleanly in front
  for (let i = 0; i < MAX_PUFFS; i++) {
    const p = puffs[i];
    if (!p.alive) continue;
    const u = p.age / p.life;
    const fadeIn = Math.min(1, u / 0.09);
    const fadeOut = Math.pow(1 - u, 1.35);
    const opacity = fadeIn * fadeOut * p.alpha;
    if (opacity <= 0.005) continue;

    const size = p.size0 + (p.size1 - p.size0) * Math.pow(u, 0.72);
    const half = size * 0.5;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.globalAlpha = opacity;
    ctx.drawImage(SPRITES[p.sprite], -half, -half, size, size);
    ctx.restore();
  }
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

layout();
// Pre-warm the plume synchronously so the first captured frame shows full turbulence
const WARM_STEP = 1 / 60;
const warmSteps = Math.round(WARMUP_SECONDS / WARM_STEP);
for (let s = 0; s < warmSteps; s++) step(WARM_STEP);
draw();

new ResizeObserver(() => {
  layout();
  draw();
}).observe(hero);

let lastNow = performance.now();
function frame(now) {
  const wallDt = Math.min(0.45, Math.max(0.001, (now - lastNow) / 1000));
  lastNow = now;
  // Integrate in fixed substeps so motion stays responsive even under software rendering
  const steps = Math.max(1, Math.min(24, Math.ceil(wallDt / WARM_STEP)));
  const subDt = wallDt / steps;
  for (let s = 0; s < steps; s++) step(subDt);
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
