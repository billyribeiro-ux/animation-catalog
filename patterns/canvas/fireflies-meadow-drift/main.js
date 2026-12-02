/**
 * Fireflies Meadow Drift.
 * Soft bioluminescent fireflies drift with smooth Perlin-like wandering and asynchronous
 * warm-gold glow pulses over a twilight meadow silhouette.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FIREFLY_COUNT = 85; // number of drifting fireflies
const DRIFT_SPEED = 28; // base wandering speed in px/s
const PULSE_FREQ = 0.85; // base glow pulse frequency in Hz
const GLOW_SCALE = 34; // maximum halo diameter in px
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1280;
let height = 720;

const fx = new Float32Array(FIREFLY_COUNT);
const fy = new Float32Array(FIREFLY_COUNT);
const seedA = new Float32Array(FIREFLY_COUNT);
const seedB = new Float32Array(FIREFLY_COUNT);
const phase = new Float32Array(FIREFLY_COUNT);
const freq = new Float32Array(FIREFLY_COUNT);
const depth = new Float32Array(FIREFLY_COUNT);

let seed = 6029;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

// Pre-bake warm-gold bioluminescent glow sprite
const glowSprite = document.createElement('canvas');
glowSprite.width = 64;
glowSprite.height = 64;
const gctx = glowSprite.getContext('2d');
const grad = gctx.createRadialGradient(32, 32, 0, 32, 32, 32);
grad.addColorStop(0, 'rgba(255, 248, 205, 1)');
grad.addColorStop(0.22, 'rgba(247, 213, 108, 0.72)');
grad.addColorStop(0.55, 'rgba(218, 165, 52, 0.22)');
grad.addColorStop(1, 'rgba(218, 165, 52, 0)');
gctx.fillStyle = grad;
gctx.fillRect(0, 0, 64, 64);

let skyGrad = null;

function initFireflies() {
  for (let i = 0; i < FIREFLY_COUNT; i++) {
    fx[i] = rand() * width;
    fy[i] = height * (0.14 + rand() * 0.78);
    seedA[i] = rand() * 100;
    seedB[i] = rand() * 100;
    phase[i] = rand() * Math.PI * 2;
    freq[i] = PULSE_FREQ * (0.65 + rand() * 0.75);
    depth[i] = 0.45 + rand() * 0.85;
  }
}

function buildSky() {
  skyGrad = ctx.createLinearGradient(0, 0, 0, height);
  skyGrad.addColorStop(0, '#050b09');
  skyGrad.addColorStop(0.65, '#0b1913');
  skyGrad.addColorStop(1, '#102419');
}

function step(dt, t) {
  for (let i = 0; i < FIREFLY_COUNT; i++) {
    const a =
      Math.sin(t * 0.45 + seedA[i]) * Math.PI +
      Math.cos(t * 0.27 + seedB[i]) * 1.4;
    const spd = DRIFT_SPEED * depth[i];
    fx[i] += Math.cos(a) * spd * dt;
    fy[i] += Math.sin(a) * spd * 0.65 * dt - 4 * dt;

    if (fx[i] < -20) fx[i] = width + 20;
    else if (fx[i] > width + 20) fx[i] = -20;
    if (fy[i] < height * 0.08) fy[i] = height * 0.9;
    else if (fy[i] > height * 0.94) fy[i] = height * 0.14;
  }
}

function draw(t) {
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, width, height);

  // Fireflies with additive bioluminescent glow
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < FIREFLY_COUNT; i++) {
    const wave = 0.5 + 0.5 * Math.sin(t * freq[i] * Math.PI * 2 + phase[i]);
    const pulse = 0.18 + 0.82 * wave * wave;
    const size = GLOW_SCALE * depth[i] * (0.55 + 0.55 * pulse);
    ctx.globalAlpha = pulse * (0.45 + 0.55 * depth[i]);
    ctx.drawImage(glowSprite, fx[i] - size * 0.5, fy[i] - size * 0.5, size, size);
  }
  ctx.restore();
  ctx.globalAlpha = 1;

  // Soft meadow horizon silhouette
  ctx.fillStyle = '#050c08';
  ctx.beginPath();
  ctx.moveTo(0, height);
  for (let x = 0; x <= width; x += 40) {
    const h =
      height * 0.88 +
      Math.sin(x * 0.004) * 18 +
      Math.cos(x * 0.011 + 1.2) * 9;
    ctx.lineTo(x, h);
  }
  ctx.lineTo(width, height);
  ctx.closePath();
  ctx.fill();
}

function resize() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  buildSky();
  initFireflies();
  draw(0);
}

resize();
new ResizeObserver(resize).observe(hero);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.12, Math.max(0.008, (now - last) / 1000));
  last = now;
  const t = now / 1000;
  step(dt, t);
  draw(t);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
