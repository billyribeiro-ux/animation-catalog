/**
 * Sparkle star trail.
 *
 * Sprinkles crisp 4-point astroid star sparkles along the pointer path. Each star twinkles
 * with a high-frequency shimmer, rotates gently, drifts outward and scales down cleanly to
 * zero as its lifetime expires.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SPAWN_STEP = 14; // px distance between consecutive trail emissions
const BURST_PER_STEP = 2; // stars spawned at each trail step
const STAR_LIFE = 2.4; // seconds before a sparkle scales down and vanishes
const MIN_RADIUS = 10; // px minimum star tip radius
const MAX_RADIUS = 30; // px maximum star tip radius
const DRIFT_SPEED = 22; // px/sec gentle outward float velocity
const TWINKLE_HZ = 6.5; // twinkle pulse frequency
const COLORS = ['#fffaf0', '#ffe39c', '#ffd16e', '#d9ecff', '#f3c6ff'];
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const countEl = document.querySelector('[data-count]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let width = 1;
let height = 1;
let lastPointer = null;
let lastTime = performance.now();

const sparkles = [];
const ambientStars = [];

// Deterministic PRNG for clean, repeatable sparkle variety
let seed = 4219;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

function buildAmbient() {
  ambientStars.length = 0;
  for (let i = 0; i < 42; i++) {
    ambientStars.push({
      x: rand() * width,
      y: rand() * height,
      r: 1.5 + rand() * 3.8,
      phase: rand() * Math.PI * 2,
      speed: 1.2 + rand() * 2.4,
    });
  }
}

function resize() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  buildAmbient();
}

function emitStar(x, y, scaleBoost = 1) {
  const angle = rand() * Math.PI * 2;
  const speed = (0.35 + rand() * 0.65) * DRIFT_SPEED;
  const jitter = 6 + rand() * 22;
  const jAng = rand() * Math.PI * 2;
  sparkles.push({
    x: x + Math.cos(jAng) * jitter,
    y: y + Math.sin(jAng) * jitter,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed + 6,
    radius: (MIN_RADIUS + rand() * (MAX_RADIUS - MIN_RADIUS)) * scaleBoost,
    rot: rand() * Math.PI * 0.5,
    vrot: (rand() - 0.5) * 1.9,
    age: 0,
    life: STAR_LIFE * (0.8 + rand() * 0.45),
    phase: rand() * Math.PI * 2,
    color: COLORS[Math.floor(rand() * COLORS.length)],
  });
}

window.addEventListener('pointermove', (event) => {
  const rect = stage.getBoundingClientRect();
  const x = event.clientX - rect.left;
  const y = event.clientY - rect.top;

  if (!lastPointer) {
    // Emit an initial welcoming flourish at the first pointer position
    for (let i = 0; i < 8; i++) emitStar(x, y, 1.15);
    lastPointer = { x, y };
    return;
  }

  const dx = x - lastPointer.x;
  const dy = y - lastPointer.y;
  const dist = Math.hypot(dx, dy);
  const steps = Math.max(1, Math.min(28, Math.floor(dist / SPAWN_STEP)));

  for (let s = 1; s <= steps; s++) {
    const f = s / steps;
    const sx = lastPointer.x + dx * f;
    const sy = lastPointer.y + dy * f;
    for (let b = 0; b < BURST_PER_STEP; b++) {
      emitStar(sx, sy, s === steps ? 1.25 : 0.95);
    }
  }

  lastPointer.x = x;
  lastPointer.y = y;
});

function drawFourPointStar(x, y, r, rot, color, alpha) {
  if (r <= 0.4 || alpha <= 0.01) return;
  const inner = r * 0.16;

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.globalAlpha = alpha;

  // Soft outer halo behind each star
  ctx.fillStyle = color;
  ctx.globalAlpha = alpha * 0.24;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.55, 0, Math.PI * 2);
  ctx.fill();

  // Crisp 4-point astroid star silhouette
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.quadraticCurveTo(inner, -inner, r, 0);
  ctx.quadraticCurveTo(inner, inner, 0, r);
  ctx.quadraticCurveTo(-inner, inner, -r, 0);
  ctx.quadraticCurveTo(-inner, -inner, 0, -r);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();

  // Bright core glint
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(1.2, r * 0.14), 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function render(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  const tSec = now / 1000;

  ctx.clearRect(0, 0, width, height);

  // Subtle background starlight
  for (const s of ambientStars) {
    const pulse = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(tSec * s.speed + s.phase));
    drawFourPointStar(s.x, s.y, s.r * (0.8 + 0.35 * pulse), 0, '#dcd6f7', pulse * 0.48);
  }

  // Update and draw active pointer trail sparkles
  for (let i = sparkles.length - 1; i >= 0; i--) {
    const p = sparkles[i];
    p.age += dt;
    if (p.age >= p.life) {
      sparkles.splice(i, 1);
      continue;
    }

    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.97;
    p.vy *= 0.97;
    p.rot += p.vrot * dt;

    const progress = p.age / p.life;
    const popIn = Math.min(1, p.age / 0.12);
    const scaleOut = Math.pow(1 - progress, 1.35);
    const twinkle = 0.72 + 0.28 * Math.sin(tSec * TWINKLE_HZ * Math.PI * 2 + p.phase);
    const radius = p.radius * popIn * scaleOut * twinkle;
    const alpha = Math.min(1, (1 - progress) * 1.35) * (0.75 + 0.25 * twinkle);

    drawFourPointStar(p.x, p.y, radius, p.rot, p.color, alpha);
  }

  countEl.textContent = `ACTIVE SPARKLES · ${String(sparkles.length).padStart(2, '0')}`;
  requestAnimationFrame(render);
}

new ResizeObserver(resize).observe(stage);
resize();
requestAnimationFrame(render);
