/**
 * Velocity Spark Emitter.
 *
 * Fast pointer sweeps strike directional micro-sparks that arc downward under gravity and
 * air drag with incandescent streak trails; slow or resting pointer states settle into a
 * quiet, breathing amber glow.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SPARK_THRESHOLD = 140; // pointer speed (px/s) above which sparks ignite
const GRAVITY = 310; // downward acceleration in px/s²
const DRAG = 0.984; // per-60Hz-tick air drag multiplier
const SPARK_LIFE = 2.6; // base spark lifetime in seconds
const SPARKS_PER_STEP = 8; // sparks emitted on a brisk sweep step
const GLOW_RADIUS = 128; // radius of the quiet resting ember halo in pixels
const MAX_SPARKS = 520; // cap on concurrent active sparks
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const modeEl = document.querySelector('[data-mode]');
const sparksEl = document.querySelector('[data-sparks]');
const velEl = document.querySelector('[data-vel]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let width = 1;
let height = 1;
let seed = 73;

function rand() {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
}

// Pre-rendered warm tungsten glow sprite (zero per-frame gradient allocations)
const GLOW_SIZE = 128;
const glowSprite = document.createElement('canvas');
glowSprite.width = GLOW_SIZE;
glowSprite.height = GLOW_SIZE;
{
  const gctx = glowSprite.getContext('2d');
  const half = GLOW_SIZE / 2;
  const g = gctx.createRadialGradient(half, half, 0, half, half, half);
  g.addColorStop(0, 'rgba(255, 248, 224, 0.9)');
  g.addColorStop(0.2, 'rgba(255, 179, 71, 0.56)');
  g.addColorStop(0.54, 'rgba(255, 90, 31, 0.18)');
  g.addColorStop(1, 'rgba(255, 70, 20, 0)');
  gctx.fillStyle = g;
  gctx.fillRect(0, 0, GLOW_SIZE, GLOW_SIZE);
}

const sparks = [];
const pointer = {
  x: 0,
  y: 0,
  smoothX: 0,
  smoothY: 0,
  speed: 0,
  active: false,
};
let lastMove = null;
let initialized = false;

function emitSparks(x, y, vx, vy, speed) {
  const dir = Math.atan2(vy, vx);
  const intensity = Math.min(1.6, 0.55 + speed / 1200);
  const count = Math.round(SPARKS_PER_STEP * intensity);

  for (let i = 0; i < count; i++) {
    const spread = (rand() - 0.5) * 0.95;
    const launchAngle = dir + spread;
    const launchSpeed = (120 + rand() * 320) * (0.65 + intensity * 0.45);
    sparks.push({
      x: x + (rand() - 0.5) * 8,
      y: y + (rand() - 0.5) * 8,
      vx: Math.cos(launchAngle) * launchSpeed + vx * 0.16,
      vy: Math.sin(launchAngle) * launchSpeed + vy * 0.16 - 45 * rand(),
      age: 0,
      life: SPARK_LIFE * (0.72 + rand() * 0.56),
      size: 1.3 + rand() * 2.1,
      heat: 0.75 + rand() * 0.25,
    });
  }

  if (sparks.length > MAX_SPARKS) {
    sparks.splice(0, sparks.length - MAX_SPARKS);
  }
}

function handleMove(clientX, clientY) {
  const rect = stage.getBoundingClientRect();
  const x = clientX - rect.left;
  const y = clientY - rect.top;
  const now = performance.now() / 1000;

  pointer.x = x;
  pointer.y = y;
  pointer.active = true;

  if (!lastMove) {
    pointer.smoothX = x;
    pointer.smoothY = y;
    lastMove = { x, y, t: now };
    return;
  }

  const dx = x - lastMove.x;
  const dy = y - lastMove.y;
  const dist = Math.hypot(dx, dy);
  const dt = Math.max(0.014, now - lastMove.t);
  const speed = Math.min(2800, dist / dt);
  pointer.speed = Math.max(pointer.speed * 0.55, speed);

  if (speed >= SPARK_THRESHOLD || dist >= 10) {
    emitSparks(x, y, dx / dt, dy / dt, Math.max(speed, dist * 24));
  }

  lastMove = { x, y, t: now };
}

stage.addEventListener('pointermove', (e) => handleMove(e.clientX, e.clientY));
stage.addEventListener('pointerenter', (e) => {
  lastMove = null;
  handleMove(e.clientX, e.clientY);
});

function layout() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  if (!initialized) {
    pointer.x = width * 0.74;
    pointer.y = height * 0.44;
    pointer.smoothX = pointer.x;
    pointer.smoothY = pointer.y;
    initialized = true;
  }
}

function render(dt, now) {
  const follow = 1 - Math.exp(-12 * dt);
  pointer.smoothX += (pointer.x - pointer.smoothX) * follow;
  pointer.smoothY += (pointer.y - pointer.smoothY) * follow;
  pointer.speed *= Math.exp(-3.2 * dt);

  ctx.globalCompositeOperation = 'source-over';
  ctx.clearRect(0, 0, width, height);

  // Quiet breathing glow around pointer (intensifies subtly during active sparks)
  const breath = 0.92 + 0.08 * Math.sin(now * 2.4);
  const glowR = GLOW_RADIUS * breath * (1 + Math.min(0.45, pointer.speed / 1600));
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = pointer.active ? 0.85 : 0.58;
  ctx.drawImage(glowSprite, pointer.smoothX - glowR, pointer.smoothY - glowR, glowR * 2, glowR * 2);

  // Update and draw directional micro-sparks
  const dragStep = Math.pow(DRAG, dt * 60);
  ctx.lineCap = 'round';

  for (let i = sparks.length - 1; i >= 0; i--) {
    const p = sparks[i];
    p.age += dt;
    if (p.age >= p.life) {
      sparks.splice(i, 1);
      continue;
    }

    p.vx *= dragStep;
    p.vy = p.vy * dragStep + GRAVITY * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;

    // Gentle floor bounce for low arcing embers
    if (p.y > height - 10) {
      p.y = height - 10;
      p.vy *= -0.35;
      p.vx *= 0.72;
    }

    const remaining = 1 - p.age / p.life;
    const alpha = Math.pow(remaining, 1.25);
    const tailDt = 0.036;
    const tx = p.x - p.vx * tailDt;
    const ty = p.y - p.vy * tailDt;

    // Cool from white-hot -> molten gold -> deep ember orange
    const r = 255;
    const g = Math.round(92 + 160 * Math.pow(remaining, 0.85));
    const b = Math.round(32 + 188 * Math.pow(remaining, 2.2));

    ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${alpha * 0.95})`;
    ctx.lineWidth = p.size * (0.45 + remaining * 0.75);
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();

    // Soft ember halo on bright sparks
    if (remaining > 0.35) {
      const hr = p.size * 5.2 * remaining;
      ctx.globalAlpha = alpha * 0.55;
      ctx.drawImage(glowSprite, p.x - hr, p.y - hr, hr * 2, hr * 2);
      ctx.globalAlpha = 1;
    }
  }
  ctx.restore();

  // Delicate tungsten core pin at pointer focus
  ctx.beginPath();
  ctx.arc(pointer.smoothX, pointer.smoothY, 3.2, 0, Math.PI * 2);
  ctx.fillStyle = '#fff5d6';
  ctx.fill();

  const activeMode = sparks.length > 0 || pointer.speed >= SPARK_THRESHOLD ? 'SPARK BURST' : 'QUIET GLOW';
  modeEl.textContent = activeMode;
  sparksEl.textContent = String(sparks.length).padStart(3, '0');
  velEl.textContent = `${String(Math.round(pointer.speed)).padStart(4, '0')} px/s`;
}

new ResizeObserver(() => {
  layout();
  render(0.016, performance.now() / 1000);
}).observe(stage);

layout();
render(0.016, 0);

let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(0.1, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;
  render(dt, now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
