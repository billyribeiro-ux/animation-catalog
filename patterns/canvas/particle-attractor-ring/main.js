/**
 * Particle Attractor Ring.
 * Hundreds of glowing particles swarm around a pulsing circular attractor ring with smooth
 * 2D Perlin noise jitter. Glow sprites are pre-rendered once to offscreen canvases and blitted
 * with additive compositing for fast software rendering.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PARTICLE_COUNT = 850; // number of swarming particles
const RING_RADIUS_RATIO = 0.29; // base attractor radius relative to min viewport dimension
const PULSE_AMPLITUDE = 0.16; // fractional radial breathing amplitude
const PULSE_SPEED = 2.1; // breathing frequency in rad/s
const NOISE_SCALE = 0.0085; // spatial scale of Perlin jitter field
const NOISE_STRENGTH = 68; // radial/tangential noise displacement in px
const ORBIT_SPEED = 1.25; // base angular velocity in rad/s
const SPRING = 6.5; // attraction pull back toward the ring manifold
const DAMPING = 0.88; // velocity damping per 60Hz step
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const pulseEl = document.querySelector('[data-pulse]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

// Deterministic 2D Perlin gradient noise table
const perm = new Uint8Array(512);
const gradX = new Float32Array(256);
const gradY = new Float32Array(256);
let rng = 4219;
const rand = () => {
  rng = (rng * 16807) % 2147483647;
  return (rng - 1) / 2147483646;
};
{
  const p = new Uint8Array(256);
  for (let i = 0; i < 256; i++) {
    p[i] = i;
    const a = rand() * Math.PI * 2;
    gradX[i] = Math.cos(a);
    gradY[i] = Math.sin(a);
  }
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const t = p[i];
    p[i] = p[j];
    p[j] = t;
  }
  for (let i = 0; i < 512; i++) perm[i] = p[i & 255];
}

function perlin2(x, y) {
  const xi = Math.floor(x) & 255;
  const yi = Math.floor(y) & 255;
  const xf = x - Math.floor(x);
  const yf = y - Math.floor(y);
  const u = xf * xf * xf * (xf * (xf * 6 - 15) + 10);
  const v = yf * yf * yf * (yf * (yf * 6 - 15) + 10);
  const aa = perm[perm[xi] + yi];
  const ab = perm[perm[xi] + yi + 1];
  const ba = perm[perm[xi + 1] + yi];
  const bb = perm[perm[xi + 1] + yi + 1];
  const n00 = gradX[aa] * xf + gradY[aa] * yf;
  const n10 = gradX[ba] * (xf - 1) + gradY[ba] * yf;
  const n01 = gradX[ab] * xf + gradY[ab] * (yf - 1);
  const n11 = gradX[bb] * (xf - 1) + gradY[bb] * (yf - 1);
  const nx0 = n00 + (n10 - n00) * u;
  const nx1 = n01 + (n11 - n01) * u;
  return nx0 + (nx1 - nx0) * v;
}

// Pre-bake 3 colored glow sprites once so the render loop creates zero gradients
function makeSprite(inner, mid, outer) {
  const s = document.createElement('canvas');
  s.width = 32;
  s.height = 32;
  const g = s.getContext('2d');
  const grad = g.createRadialGradient(16, 16, 1, 16, 16, 16);
  grad.addColorStop(0, inner);
  grad.addColorStop(0.35, mid);
  grad.addColorStop(1, outer);
  g.fillStyle = grad;
  g.fillRect(0, 0, 32, 32);
  return s;
}
const sprites = [
  makeSprite('rgba(240,252,255,1)', 'rgba(62,242,255,0.65)', 'rgba(62,242,255,0)'),
  makeSprite('rgba(255,235,255,1)', 'rgba(208,139,255,0.65)', 'rgba(208,139,255,0)'),
  makeSprite('rgba(255,244,220,0.95)', 'rgba(110,168,255,0.55)', 'rgba(110,168,255,0)'),
];

// Flat typed arrays for particles
const px = new Float32Array(PARTICLE_COUNT);
const py = new Float32Array(PARTICLE_COUNT);
const vx = new Float32Array(PARTICLE_COUNT);
const vy = new Float32Array(PARTICLE_COUNT);
const pAngle = new Float32Array(PARTICLE_COUNT);
const pSpeed = new Float32Array(PARTICLE_COUNT);
const pOffset = new Float32Array(PARTICLE_COUNT);
const pSize = new Float32Array(PARTICLE_COUNT);
const pKind = new Uint8Array(PARTICLE_COUNT);

let width = 1280;
let height = 720;
let simTime = 0;
let lastMs = performance.now();

function initParticles() {
  const cx = width * 0.65;
  const cy = height * 0.5;
  const baseR = Math.min(width, height) * RING_RADIUS_RATIO;
  for (let i = 0; i < PARTICLE_COUNT; i++) {
    const a = rand() * Math.PI * 2;
    const band = (rand() - 0.5) * 2;
    const r = baseR + band * 34;
    pAngle[i] = a;
    pSpeed[i] = ORBIT_SPEED * (0.65 + rand() * 0.85) * (rand() < 0.14 ? -0.6 : 1);
    pOffset[i] = band * 26;
    pSize[i] = 7 + rand() * 14;
    pKind[i] = i % 3;
    px[i] = cx + Math.cos(a) * r;
    py[i] = cy + Math.sin(a) * r;
    vx[i] = 0;
    vy[i] = 0;
  }
}

function step(dt) {
  simTime += dt;
  const cx = width * 0.65;
  const cy = height * 0.5;
  const pulse = 1 + Math.sin(simTime * PULSE_SPEED) * PULSE_AMPLITUDE;
  const baseR = Math.min(width, height) * RING_RADIUS_RATIO * pulse;
  const damp = Math.pow(DAMPING, dt * 60);

  for (let i = 0; i < PARTICLE_COUNT; i++) {
    pAngle[i] += pSpeed[i] * dt;
    const a = pAngle[i];
    const n1 = perlin2(px[i] * NOISE_SCALE + simTime * 0.55, py[i] * NOISE_SCALE - simTime * 0.42);
    const n2 = perlin2(py[i] * NOISE_SCALE - simTime * 0.35 + 17.3, px[i] * NOISE_SCALE + simTime * 0.48);
    const targetR = baseR + pOffset[i] + n1 * NOISE_STRENGTH;
    const tx = cx + Math.cos(a) * targetR + n2 * NOISE_STRENGTH * 0.45;
    const ty = cy + Math.sin(a) * targetR + n1 * NOISE_STRENGTH * 0.35;

    vx[i] = (vx[i] + (tx - px[i]) * SPRING * dt) * damp;
    vy[i] = (vy[i] + (ty - py[i]) * SPRING * dt) * damp;
    px[i] += vx[i] * dt * 6;
    py[i] += vy[i] * dt * 6;
  }
}

function layout() {
  const prevW = width;
  const prevH = height;
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (Math.abs(width - prevW) > 4 || Math.abs(height - prevH) > 4) {
    initParticles();
    for (let k = 0; k < 50; k++) step(1 / 60);
  }
}

function render() {
  const cx = width * 0.65;
  const cy = height * 0.5;
  const pulse = 1 + Math.sin(simTime * PULSE_SPEED) * PULSE_AMPLITUDE;
  const baseR = Math.min(width, height) * RING_RADIUS_RATIO * pulse;

  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = '#06070d';
  ctx.fillRect(0, 0, width, height);

  // Subtle ambient halo rings
  ctx.strokeStyle = 'rgba(130, 165, 255, 0.14)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, baseR, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(208, 139, 255, 0.08)';
  ctx.beginPath();
  ctx.arc(cx, cy, baseR * 1.24, 0, Math.PI * 2);
  ctx.stroke();

  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < PARTICLE_COUNT; i++) {
    const s = pSize[i];
    ctx.drawImage(sprites[pKind[i]], px[i] - s * 0.5, py[i] - s * 0.5, s, s);
  }
  ctx.globalCompositeOperation = 'source-over';
  pulseEl.textContent = `${pulse.toFixed(2)}×`;
}

new ResizeObserver(layout).observe(hero);
layout();
initParticles();
for (let k = 0; k < 80; k++) step(1 / 60);
render();

function frame(now) {
  const rawDt = Math.min(0.4, Math.max(0.001, (now - lastMs) / 1000));
  lastMs = now;
  const substeps = Math.max(1, Math.min(20, Math.ceil(rawDt / (1 / 60))));
  const dt = rawDt / substeps;
  for (let s = 0; s < substeps; s++) step(dt);
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
