/**
 * Neon Laser Tail.
 * Renders a layered additive neon beam with cyan/magenta outer bloom and a hot white filament
 * core. Pre-renders glow sprites once offscreen to avoid per-frame gradient allocations, and
 * emits kinetic plasma sparks on rapid sweeps.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LIFETIME = 2.6; // seconds the laser stroke lingers before fading out
const CORE_WIDTH = 3.2; // base width (px) of the white-hot center filament
const BLOOM_SCALE = 7.5; // multiplier for the widest outer glow pass
const SPARK_SPEED = 240; // velocity (px/s) above which plasma sparks shed
const STEP_PX = 8; // interpolation spacing along fast sweeps
const PRIMARY_HUE = [34, 243, 255]; // electric cyan RGB
const ACCENT_HUE = [255, 42, 148]; // hot magenta RGB
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const fluxEl = document.querySelector('[data-flux]');
const posEl = document.querySelector('[data-pos]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let viewW = 1;
let viewH = 1;

// Pre-render soft glow sprites once to keep software rendering fast under additive blending.
function makeGlowSprite(rgb, size = 128) {
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const gctx = off.getContext('2d');
  const half = size / 2;
  const grad = gctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.22, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0.78)`);
  grad.addColorStop(0.55, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0.2)`);
  grad.addColorStop(1, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0)`);
  gctx.fillStyle = grad;
  gctx.fillRect(0, 0, size, size);
  return off;
}

const cyanSprite = makeGlowSprite(PRIMARY_HUE, 128);
const magentaSprite = makeGlowSprite(ACCENT_HUE, 128);

const trail = [];
const sparks = [];
let seed = 419;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

const pointer = {
  active: false,
  x: 0,
  y: 0,
  lastX: 0,
  lastY: 0,
  lastTime: 0,
  energy: 0,
};

function resize() {
  viewW = Math.max(1, stage.clientWidth);
  viewH = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(viewW * DPR);
  canvas.height = Math.round(viewH * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function mixRgb(a, b, t) {
  const r = Math.round(a[0] + (b[0] - a[0]) * t);
  const g = Math.round(a[1] + (b[1] - a[1]) * t);
  const bl = Math.round(a[2] + (b[2] - a[2]) * t);
  return `${r}, ${g}, ${bl}`;
}

function spawnSpark(x, y, vx, vy, energy, now) {
  const spread = (rand() - 0.5) * 1.3;
  const speed = 35 + rand() * 120 * (0.5 + energy);
  const angle = Math.atan2(vy, vx) + Math.PI + spread;
  sparks.push({
    x,
    y,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    size: 10 + rand() * 18,
    born: now,
    life: 0.7 + rand() * 1.1,
    hot: rand() > 0.45,
  });
  if (sparks.length > 90) sparks.shift();
}

function onPointerMove(e) {
  const rect = stage.getBoundingClientRect();
  const x = e.clientX - rect.left;
  const y = e.clientY - rect.top;
  const now = performance.now() / 1000;

  if (!pointer.active) {
    pointer.active = true;
    pointer.x = x;
    pointer.y = y;
    pointer.lastX = x;
    pointer.lastY = y;
    pointer.lastTime = now;
    pointer.energy = 0.5;
    trail.push({ x, y, born: now, energy: 0.5 });
    return;
  }

  const dx = x - pointer.lastX;
  const dy = y - pointer.lastY;
  const dist = Math.hypot(dx, dy);
  const dt = Math.max(0.008, now - pointer.lastTime);
  const speed = dist / dt;
  const norm = Math.min(1, speed / 1500);
  pointer.energy = Math.min(1, pointer.energy * 0.65 + norm * 0.55 + 0.12);

  const steps = Math.max(1, Math.min(26, Math.ceil(dist / STEP_PX)));
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const sx = pointer.lastX + dx * t;
    const sy = pointer.lastY + dy * t;
    const sampleTime = pointer.lastTime + (now - pointer.lastTime) * t;
    trail.push({ x: sx, y: sy, born: sampleTime, energy: pointer.energy });
    if (speed > SPARK_SPEED && i % 3 === 0) {
      spawnSpark(sx, sy, dx, dy, pointer.energy, sampleTime);
    }
  }
  if (trail.length > 320) trail.splice(0, trail.length - 320);

  pointer.x = x;
  pointer.y = y;
  pointer.lastX = x;
  pointer.lastY = y;
  pointer.lastTime = now;
}

window.addEventListener('pointermove', onPointerMove, { passive: true });
new ResizeObserver(resize).observe(stage);
resize();

let prevTime = performance.now() / 1000;

function drawLaser(now) {
  while (trail.length && now - trail[0].born > LIFETIME) {
    trail.shift();
  }
  if (trail.length < 2) return;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const n = trail.length;
  // Draw tapered luminous segments in 3 additive passes: wide bloom, mid neon, white filament.
  for (let i = 1; i < n; i++) {
    const a = trail[i - 1];
    const b = trail[i];
    const age = Math.min(1, (now - b.born) / LIFETIME);
    const fade = Math.pow(1 - age, 1.45);
    const taper = Math.pow(i / n, 0.7) * fade;
    if (taper <= 0.015) continue;

    const widthBoost = 1 + b.energy * 0.9;
    const chromaMix = Math.min(1, b.energy * 0.75 + age * 0.45);
    const outerColor = mixRgb(PRIMARY_HUE, ACCENT_HUE, chromaMix);
    const innerColor = mixRgb(PRIMARY_HUE, ACCENT_HUE, chromaMix * 0.45);

    // Pass 1: wide diffused outer plasma halo
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.strokeStyle = `rgba(${outerColor}, ${(fade * 0.16).toFixed(3)})`;
    ctx.lineWidth = CORE_WIDTH * BLOOM_SCALE * taper * widthBoost;
    ctx.stroke();

    // Pass 2: saturated neon body
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.strokeStyle = `rgba(${innerColor}, ${(fade * 0.58).toFixed(3)})`;
    ctx.lineWidth = CORE_WIDTH * 2.6 * taper * widthBoost;
    ctx.stroke();

    // Pass 3: incandescent white core filament
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.strokeStyle = `rgba(255, 255, 255, ${(fade * 0.95).toFixed(3)})`;
    ctx.lineWidth = Math.max(0.8, CORE_WIDTH * taper * widthBoost);
    ctx.stroke();
  }

  // Blit pre-rendered glow sprites along hot sparks.
  for (let i = sparks.length - 1; i >= 0; i--) {
    const s = sparks[i];
    const age = now - s.born;
    if (age >= s.life) {
      sparks.splice(i, 1);
      continue;
    }
    const p = age / s.life;
    const fade = Math.pow(1 - p, 1.5);
    const px = s.x + s.vx * age * (1 - p * 0.35);
    const py = s.y + s.vy * age * (1 - p * 0.35);
    const r = s.size * (0.4 + 0.6 * fade);
    ctx.globalAlpha = fade * 0.85;
    ctx.drawImage(s.hot ? magentaSprite : cyanSprite, px - r, py - r, r * 2, r * 2);
  }

  // Active laser emitter flare at pointer tip.
  if (pointer.active) {
    const pulse = 1 + Math.sin(now * 8) * 0.12;
    const headR = (38 + pointer.energy * 36) * pulse;
    ctx.globalAlpha = 0.85;
    ctx.drawImage(cyanSprite, pointer.x - headR, pointer.y - headR, headR * 2, headR * 2);
    const innerR = headR * 0.42;
    ctx.globalAlpha = 0.9;
    ctx.drawImage(magentaSprite, pointer.x - innerR, pointer.y - innerR, innerR * 2, innerR * 2);
  }

  ctx.restore();
}

function render(nowMs) {
  const now = nowMs / 1000;
  const dt = Math.min(0.1, Math.max(0.001, now - prevTime));
  prevTime = now;

  ctx.clearRect(0, 0, viewW, viewH);

  if (pointer.active) {
    pointer.energy = Math.max(0.18, pointer.energy * Math.pow(0.38, dt));
    drawLaser(now);

    fluxEl.textContent = pointer.energy.toFixed(2);
    posEl.textContent = `${String(Math.round(pointer.x)).padStart(4, '0')}, ${String(Math.round(pointer.y)).padStart(4, '0')}`;
  }

  requestAnimationFrame(render);
}

requestAnimationFrame(render);
