/**
 * Trail Comet Particles: a bright comet head tracks the pointer with smooth inertial lag,
 * drawing a tapering cyan ion ribbon and shedding glowing stardust particles rendered via
 * pre-baked offscreen glow sprites for fast software-compositor performance.
 */

// --- Tunables ---------------------------------------------------------------------------------
const HEAD_LAG = 0.14; // per-frame interpolation factor for comet head lag
const TRAIL_LENGTH = 36; // number of spine samples in the tapering comet ribbon
const PARTICLE_LIFE = 1.65; // seconds each stardust particle glows before fading
const MAX_PARTICLES = 220; // cap on active glowing stardust sparks
const DRIFT_SPEED = 42; // gentle solar-wind drift speed in px/s along the tail
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const dustEl = document.querySelector('[data-dust]');
const vecEl = document.querySelector('[data-vec]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let width = 1280;
let height = 720;

// Pre-render glow sprites once so the frame loop allocates zero gradients
function createGlowSprite(size, innerColor, midColor, outerColor) {
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const gctx = off.getContext('2d');
  const half = size * 0.5;
  const grad = gctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0, innerColor);
  grad.addColorStop(0.28, midColor);
  grad.addColorStop(0.62, outerColor);
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  gctx.fillStyle = grad;
  gctx.fillRect(0, 0, size, size);
  return off;
}

const headSprite = createGlowSprite(112, 'rgba(255,255,255,1)', 'rgba(136,244,255,0.88)', 'rgba(14,165,233,0.22)');
const dustSprite = createGlowSprite(44, 'rgba(235,253,255,0.95)', 'rgba(56,226,255,0.58)', 'rgba(14,132,216,0.08)');

// Deterministic starfield backdrop
let seed = 42;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const stars = Array.from({ length: 110 }, () => ({
  nx: rand(),
  ny: rand(),
  r: 0.55 + rand() * 1.35,
  alpha: 0.16 + rand() * 0.48,
}));

const comet = {
  x: width * 0.78,
  y: height * 0.28,
  tx: width * 0.78,
  ty: height * 0.28,
  dirX: -0.82,
  dirY: 0.57,
  active: false,
};

const trail = [];
const particles = [];

function seedRestingComet() {
  comet.x = width * 0.78;
  comet.y = height * 0.28;
  comet.tx = comet.x;
  comet.ty = comet.y;
  trail.length = 0;
  for (let i = 0; i < TRAIL_LENGTH; i++) {
    trail.push({
      x: comet.x + i * 3.4,
      y: comet.y - i * 1.9,
    });
  }
}

function resize() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (!comet.active) seedRestingComet();
}

function emitDust(x, y, vx, vy, count) {
  for (let i = 0; i < count; i++) {
    const spreadAngle = (rand() - 0.5) * 1.5;
    const speed = (0.35 + rand() * 0.95) * DRIFT_SPEED;
    const baseAngle = Math.atan2(vy, vx) + spreadAngle;
    particles.push({
      x: x + (rand() - 0.5) * 10,
      y: y + (rand() - 0.5) * 10,
      vx: Math.cos(baseAngle) * speed,
      vy: Math.sin(baseAngle) * speed,
      size: 6 + rand() * 16,
      age: 0,
      life: PARTICLE_LIFE * (0.6 + rand() * 0.55),
    });
  }
  if (particles.length > MAX_PARTICLES) {
    particles.splice(0, particles.length - MAX_PARTICLES);
  }
}

function onPointer(event) {
  const rect = stage.getBoundingClientRect();
  comet.tx = event.clientX - rect.left;
  comet.ty = event.clientY - rect.top;
  comet.active = true;
}

function onLeave() {
  comet.active = false;
  comet.tx = width * 0.78;
  comet.ty = height * 0.28;
}

stage.addEventListener('pointerenter', onPointer);
stage.addEventListener('pointermove', onPointer);
stage.addEventListener('pointerleave', onLeave);
new ResizeObserver(resize).observe(stage);
resize();

// Pre-warm a light stardust plume at resting position so frame 0 looks crisp and intentional
for (let k = 0; k < 22; k++) {
  emitDust(comet.x + k * 4.2, comet.y - k * 2.2, 1, -0.55, 1);
  particles[particles.length - 1].age = (k / 26) * PARTICLE_LIFE;
}

let lastTime = performance.now();
function frame(now) {
  const rawDt = Math.min(0.18, Math.max(0.004, (now - lastTime) / 1000));
  lastTime = now;
  const subSteps = Math.max(1, Math.ceil(rawDt / 0.016));
  const dt = rawDt / subSteps;

  for (let s = 0; s < subSteps; s++) {
    const prevX = comet.x;
    const prevY = comet.y;
    const blend = 1 - Math.pow(1 - HEAD_LAG, dt * 60);
    comet.x += (comet.tx - comet.x) * blend;
    comet.y += (comet.ty - comet.y) * blend;

    const dx = comet.x - prevX;
    const dy = comet.y - prevY;
    const speed = Math.hypot(dx, dy);

    if (speed > 0.35) {
      comet.dirX = dx / speed;
      comet.dirY = dy / speed;
    }

    // Shift spine tail: drift back gently along opposite travel vector so tail stays tapering even near rest
    trail.unshift({ x: comet.x, y: comet.y });
    if (trail.length > TRAIL_LENGTH) trail.pop();
    const wakeDrift = speed < 1.2 ? 2.4 * (dt * 60) : 0.65 * (dt * 60);
    for (let i = 1; i < trail.length; i++) {
      const weight = i / TRAIL_LENGTH;
      trail[i].x -= comet.dirX * wakeDrift * weight;
      trail[i].y -= comet.dirY * wakeDrift * weight;
    }

    const emitCount = speed > 2.2 ? Math.min(5, Math.ceil(speed * 0.28)) : (s === 0 ? 1 : 0);
    if (emitCount > 0) {
      emitDust(comet.x, comet.y, -comet.dirX, -comet.dirY, emitCount);
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.age += dt;
      if (p.age >= p.life) {
        particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.pow(0.985, dt * 60);
      p.vy *= Math.pow(0.985, dt * 60);
    }
  }

  ctx.clearRect(0, 0, width, height);

  // Draw static starfield
  for (let i = 0; i < stars.length; i++) {
    const st = stars[i];
    ctx.fillStyle = `rgba(195, 228, 255, ${st.alpha})`;
    ctx.beginPath();
    ctx.arc(st.nx * width, st.ny * height, st.r, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // Tapering glowing cyan ribbon along comet spine
  for (let i = 0; i < trail.length - 1; i++) {
    const t = 1 - i / trail.length;
    const p0 = trail[i];
    const p1 = trail[i + 1];
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
    ctx.lineCap = 'round';
    ctx.lineWidth = Math.max(0.8, t * 14);
    ctx.strokeStyle = `rgba(38, 218, 255, ${(t * t * 0.42).toFixed(3)})`;
    ctx.stroke();

    ctx.lineWidth = Math.max(0.5, t * 5.2);
    ctx.strokeStyle = `rgba(218, 252, 255, ${(t * t * 0.65).toFixed(3)})`;
    ctx.stroke();
  }

  // Shed stardust particles
  for (let i = 0; i < particles.length; i++) {
    const p = particles[i];
    const lifeFrac = 1 - p.age / p.life;
    const size = p.size * (0.45 + 0.55 * lifeFrac);
    ctx.globalAlpha = lifeFrac * lifeFrac * 0.9;
    ctx.drawImage(dustSprite, p.x - size * 0.5, p.y - size * 0.5, size, size);
  }

  // Bright comet head glow + crisp stellar core
  ctx.globalAlpha = 1;
  const headSize = comet.active ? 96 : 76;
  ctx.drawImage(headSprite, comet.x - headSize * 0.5, comet.y - headSize * 0.5, headSize, headSize);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(comet.x, comet.y, comet.active ? 4.5 : 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  dustEl.textContent = String(particles.length).padStart(3, '0');
  vecEl.textContent = `${String(Math.round((comet.x / width) * 100)).padStart(2, '0')}% / ${String(Math.round((comet.y / height) * 100)).padStart(2, '0')}%`;

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
