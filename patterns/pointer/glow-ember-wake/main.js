/**
 * Glow Ember Wake: fast pointer sweeps ignite luminous amber embers along the motion
 * path that rise with thermal buoyancy and drift with sinusoidal horizontal turbulence.
 */

// --- Tunables ---------------------------------------------------------------------------------
const MAX_EMBERS = 420; // cap on simultaneous active embers
const SPAWN_DENSITY = 0.34; // embers ignited per pixel of pointer travel
const BUOYANCY = 125; // px/s^2 upward thermal lift
const TURBULENCE_AMP = 46; // px/s horizontal sway amplitude
const EMBER_LIFE_MIN = 1.5; // minimum lifespan in seconds
const EMBER_LIFE_MAX = 2.7; // maximum lifespan in seconds
const DRAG = 1.6; // velocity damping on initial pointer impulse
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const embersEl = document.querySelector('[data-embers]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let width = 1;
let height = 1;

// Pre-render hot gold and deep orange glow sprites once (no per-frame gradient allocations).
function createEmberSprite(c0, c1, c2, size = 72) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(size / 2, size / 2, 1, size / 2, size / 2, size / 2);
  grad.addColorStop(0, c0);
  grad.addColorStop(0.28, c1);
  grad.addColorStop(1, c2);
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
}

const hotSprite = createEmberSprite('rgba(255, 250, 220, 1)', 'rgba(255, 172, 54, 0.72)', 'rgba(255, 92, 16, 0)');
const cinderSprite = createEmberSprite('rgba(255, 210, 130, 0.95)', 'rgba(235, 86, 22, 0.58)', 'rgba(180, 32, 8, 0)');

const pool = [];
let seed = 4219;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

function spawnEmber(x, y, vx, vy, heat = 1) {
  if (pool.length >= MAX_EMBERS) pool.shift();
  const life = EMBER_LIFE_MIN + rand() * (EMBER_LIFE_MAX - EMBER_LIFE_MIN);
  pool.push({
    x: x + (rand() - 0.5) * 14,
    y: y + (rand() - 0.5) * 14,
    px: x,
    py: y,
    vx: vx + (rand() - 0.5) * 70,
    vy: vy - 30 - rand() * 55,
    age: 0,
    life,
    size: (2.4 + rand() * 4.4) * (0.75 + 0.35 * heat),
    phase: rand() * Math.PI * 2,
    freq: 2.2 + rand() * 3.2,
    hot: heat > 0.55 && rand() > 0.35,
  });
}

let prevPointer = null;
let pointerPos = null;
let pointerGlow = 0;

function seedHearth() {
  pool.length = 0;
  for (let i = 0; i < 38; i++) {
    const x = width * (0.52 + rand() * 0.36);
    const y = height * (0.58 + rand() * 0.36);
    spawnEmber(x, y, (rand() - 0.5) * 16, -24 - rand() * 40, 0.65);
    pool[pool.length - 1].age = rand() * 1.4;
  }
}

function resize() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (pool.length === 0) seedHearth();
}

stage.addEventListener('pointermove', (event) => {
  const rect = stage.getBoundingClientRect();
  const x = event.clientX - rect.left;
  const y = event.clientY - rect.top;
  pointerPos = { x, y };
  pointerGlow = 1;

  if (prevPointer) {
    const dx = x - prevPointer.x;
    const dy = y - prevPointer.y;
    const dist = Math.hypot(dx, dy);
    const count = Math.min(28, Math.max(3, Math.round(dist * SPAWN_DENSITY)));
    const heat = Math.min(1.4, 0.55 + dist / 48);
    for (let i = 0; i < count; i++) {
      const t = (i + rand()) / count;
      spawnEmber(
        prevPointer.x + dx * t,
        prevPointer.y + dy * t,
        dx * 1.8,
        dy * 1.2,
        heat,
      );
    }
  } else {
    for (let i = 0; i < 16; i++) spawnEmber(x, y, 0, -25, 1.0);
  }
  prevPointer = { x, y };
});

stage.addEventListener('pointerleave', () => {
  prevPointer = null;
  pointerPos = null;
});

let ambientTimer = 0;

function step(dt, nowSec) {
  pointerGlow *= Math.exp(-3.2 * dt);

  // Subtle ambient rising hearth sparks at bottom-right so the canvas always feels warm and alive.
  ambientTimer += dt;
  while (ambientTimer > 0.085) {
    ambientTimer -= 0.085;
    spawnEmber(width * (0.55 + rand() * 0.34), height * (0.94 + rand() * 0.05), 0, -30, 0.55);
  }

  const dragFactor = Math.exp(-DRAG * dt);
  for (let i = pool.length - 1; i >= 0; i--) {
    const e = pool[i];
    e.age += dt;
    if (e.age >= e.life) {
      pool.splice(i, 1);
      continue;
    }
    e.px = e.x;
    e.py = e.y;
    e.vx *= dragFactor;
    e.vy -= BUOYANCY * dt;
    e.vy = Math.max(-240, e.vy);
    const sway = Math.sin(nowSec * e.freq + e.phase) * TURBULENCE_AMP;
    e.x += (e.vx + sway) * dt;
    e.y += e.vy * dt;
  }
}

function render(nowSec) {
  ctx.clearRect(0, 0, width, height);

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // Soft warm flare at the active pointer tip.
  if (pointerPos && pointerGlow > 0.03) {
    const flare = 92 * (0.6 + 0.4 * pointerGlow);
    ctx.globalAlpha = 0.45 * pointerGlow;
    ctx.drawImage(hotSprite, pointerPos.x - flare * 0.5, pointerPos.y - flare * 0.5, flare, flare);
  }

  for (let i = 0; i < pool.length; i++) {
    const e = pool[i];
    const progress = e.age / e.life;
    const envelope = Math.sin(Math.min(1, progress * 5) * (Math.PI / 2)) * (1 - progress) * (1 - progress * 0.35);
    const flicker = 0.78 + 0.22 * Math.sin(nowSec * 14 + e.phase * 3);
    const alpha = Math.max(0, Math.min(1, envelope * flicker));
    const radius = e.size * (1 - progress * 0.48);
    const sprite = e.hot && progress < 0.55 ? hotSprite : cinderSprite;

    // Soft additive amber halo.
    const halo = radius * 7.8;
    ctx.globalAlpha = alpha * 0.85;
    ctx.drawImage(sprite, e.x - halo * 0.5, e.y - halo * 0.5, halo, halo);

    // Bright incandescent ember streak along its rise vector.
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = progress < 0.35 ? '#fff3cc' : '#ff9b38';
    ctx.lineWidth = Math.max(1.2, radius * 0.72);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(e.px, e.py);
    ctx.lineTo(e.x, e.y);
    ctx.stroke();
  }
  ctx.restore();

  embersEl.textContent = String(pool.length).padStart(3, '0');
}

new ResizeObserver(resize).observe(stage);
resize();
render(0);

let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(0.12, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;
  const substeps = Math.max(1, Math.min(6, Math.ceil(dt / 0.02)));
  const subDt = dt / substeps;
  for (let s = 0; s < substeps; s++) step(subDt, now / 1000);
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
