/**
 * Shooting stars. A fixed field of stars twinkles over a ridge. Meteors leave on a random
 * clock, travel a straight path at a constant speed, and are drawn as a tapered trail of
 * segments that ends in a glowing head: thick and white near the head, thin and violet at the
 * tail. Each meteor fades in at birth and out towards the end of its life.
 */

// --- Tunables ---------------------------------------------------------------------------------
const STARS = 260; // fixed background stars
const EVERY = [0.35, 0.8]; // seconds between meteors
const SPEED = [680, 1040]; // px/s a meteor travels, scaled with the viewport width
const LIFE = [0.8, 1.3]; // seconds a meteor lasts
const TRAIL = [190, 360]; // px, scaled with the viewport width
const SLOPE = [12, 34]; // degrees below the horizontal
const HEAD = 15; // px: radius of the glow around a meteor's head
const SEGMENTS = 16; // strokes that make up one trail
const MAX_METEORS = 8;
const DPR_CAP = 1.5;
// ---------------------------------------------------------------------------------------------

const MOTION = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0.25 : 1;
const TAU = Math.PI * 2;
const HEAD_COLOR = [255, 248, 234];
const TAIL_COLOR = [186, 160, 255];

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const backdrop = document.querySelector('[data-backdrop]');
const paint = backdrop.getContext('2d');

const seeded = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

// One trail colour per segment, mixed once from the head colour to the tail colour.
const TRAIL_COLORS = Array.from({ length: SEGMENTS }, (_, index) => {
  const t = index / (SEGMENTS - 1);
  const mix = (a, b) => Math.round(a + (b - a) * t);
  return `rgb(${mix(HEAD_COLOR[0], TAIL_COLOR[0])}, ${mix(HEAD_COLOR[1], TAIL_COLOR[1])}, ${mix(HEAD_COLOR[2], TAIL_COLOR[2])})`;
});

const sprite = (color, size, falloff) => {
  const sheet = document.createElement('canvas');
  sheet.width = sheet.height = size;
  const g = sheet.getContext('2d');
  const half = size / 2;
  const gradient = g.createRadialGradient(half, half, 0, half, half, half);
  gradient.addColorStop(0, `rgba(${color}, 1)`);
  gradient.addColorStop(falloff, `rgba(${color}, 0.4)`);
  gradient.addColorStop(1, `rgba(${color}, 0)`);
  g.fillStyle = gradient;
  g.fillRect(0, 0, size, size);
  return sheet;
};
const starSprite = sprite('255, 250, 240', 24, 0.22);
const headGlow = sprite('255, 236, 208', 64, 0.2);

const starX = new Float32Array(STARS);
const starY = new Float32Array(STARS);
const starR = new Float32Array(STARS);
const starPhase = new Float32Array(STARS);
const starRate = new Float32Array(STARS);

const meteorX = new Float32Array(MAX_METEORS);
const meteorY = new Float32Array(MAX_METEORS);
const meteorVX = new Float32Array(MAX_METEORS);
const meteorVY = new Float32Array(MAX_METEORS);
const meteorAge = new Float32Array(MAX_METEORS);
const meteorLife = new Float32Array(MAX_METEORS);
const meteorTrail = new Float32Array(MAX_METEORS);
let meteors = 0;

let width = 0;
let height = 0;
let dpr = 1;
let unit = 1; // width / 1280
let clock = 0;
let elapsed = 0;
const between = (range) => range[0] + Math.random() * (range[1] - range[0]);

function launch(forcedLife) {
  if (meteors >= MAX_METEORS) return;
  const index = meteors++;
  const slope = (between(SLOPE) * Math.PI) / 180;
  const toLeft = Math.random() < 0.7;
  const speed = between(SPEED) * unit;
  meteorVX[index] = Math.cos(slope) * speed * (toLeft ? -1 : 1);
  meteorVY[index] = Math.sin(slope) * speed;
  meteorX[index] = (toLeft ? 0.3 + Math.random() * 0.82 : -0.12 + Math.random() * 0.82) * width;
  meteorY[index] = (-0.04 + Math.random() * 0.46) * height;
  meteorLife[index] = forcedLife ?? between(LIFE);
  meteorTrail[index] = between(TRAIL) * unit;
  meteorAge[index] = 0;
}

function step(dt) {
  elapsed += dt;
  clock -= dt;
  if (clock <= 0) {
    launch();
    clock = between(EVERY);
  }
  for (let index = 0; index < meteors; index++) {
    meteorAge[index] += dt;
    meteorX[index] += meteorVX[index] * dt;
    meteorY[index] += meteorVY[index] * dt;
    if (meteorAge[index] >= meteorLife[index]) {
      meteors--;
      meteorX[index] = meteorX[meteors];
      meteorY[index] = meteorY[meteors];
      meteorVX[index] = meteorVX[meteors];
      meteorVY[index] = meteorVY[meteors];
      meteorAge[index] = meteorAge[meteors];
      meteorLife[index] = meteorLife[meteors];
      meteorTrail[index] = meteorTrail[meteors];
      index--;
    }
  }
}

function paintBackdrop() {
  const rand = seeded(41);
  const sky = paint.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, '#06051a');
  sky.addColorStop(0.56, '#15113d');
  sky.addColorStop(0.86, '#3a2260');
  sky.addColorStop(1, '#2a1a4c');
  paint.fillStyle = sky;
  paint.fillRect(0, 0, width, height);

  const ridge = (base, amplitude, color) => {
    const stepPx = 90;
    const points = [];
    for (let i = 0, at = -stepPx; at <= width + stepPx * 2; at += stepPx, i++) {
      points.push(base + Math.sin(i * 0.72 + 1.3) * amplitude * 0.5 + (rand() - 0.5) * amplitude * 0.5);
    }
    paint.fillStyle = color;
    paint.beginPath();
    paint.moveTo(-stepPx, points[0]);
    for (let i = 1; i < points.length - 1; i++) {
      paint.quadraticCurveTo(i * stepPx - stepPx, points[i], i * stepPx - stepPx / 2, (points[i] + points[i + 1]) / 2);
    }
    paint.lineTo(width + stepPx, height);
    paint.lineTo(-stepPx, height);
    paint.closePath();
    paint.fill();
  };
  ridge(height * 0.845, 30, '#171136');
  ridge(height * 0.905, 38, '#08061c');
}

function build() {
  dpr = Math.min(window.devicePixelRatio || 1, DPR_CAP);
  width = hero.clientWidth;
  height = hero.clientHeight;
  if (!width || !height) return;
  for (const layer of [canvas, backdrop]) {
    layer.width = Math.round(width * dpr);
    layer.height = Math.round(height * dpr);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  paint.setTransform(dpr, 0, 0, dpr, 0, 0);
  unit = width / 1280;

  const rand = seeded(7);
  for (let index = 0; index < STARS; index++) {
    starX[index] = rand() * width;
    starY[index] = rand() * height * 0.82;
    starR[index] = rand() < 0.9 ? 0.9 + rand() * 0.9 : 2 + rand() * 0.8;
    starPhase[index] = rand() * TAU;
    starRate[index] = 0.6 + rand() * 2.4;
  }

  meteors = 0;
  paintBackdrop();
  // Warm up: one meteor already burning out and a fresh one in flight.
  launch(1.3);
  clock = 0.5;
  for (let tick = 0; tick < 57; tick++) step(1 / 60);
}

function draw() {
  ctx.clearRect(0, 0, width, height);

  for (let index = 0; index < STARS; index++) {
    const twinkle = 0.5 + 0.5 * Math.sin(elapsed * starRate[index] + starPhase[index]);
    const bright = starR[index] > 1.9;
    ctx.globalAlpha = bright ? 0.5 + 0.5 * twinkle : 0.22 + 0.5 * twinkle;
    const span = starR[index] * 4.4;
    ctx.drawImage(starSprite, starX[index] - span * 0.5, starY[index] - span * 0.5, span, span);
  }

  ctx.lineCap = 'round';
  for (let index = 0; index < meteors; index++) {
    const t = meteorAge[index] / meteorLife[index];
    const fade = t < 0.12 ? t / 0.12 : t > 0.7 ? 1 - (t - 0.7) / 0.3 : 1;
    const speed = Math.hypot(meteorVX[index], meteorVY[index]);
    const ux = (meteorVX[index] / speed) * meteorTrail[index];
    const uy = (meteorVY[index] / speed) * meteorTrail[index];
    const hx = meteorX[index];
    const hy = meteorY[index];
    for (let segment = 0; segment < SEGMENTS; segment++) {
      const from = segment / SEGMENTS;
      const to = (segment + 1) / SEGMENTS;
      const near = 1 - from;
      ctx.globalAlpha = near * near * fade;
      ctx.strokeStyle = TRAIL_COLORS[segment];
      ctx.lineWidth = 0.3 + 3.2 * near;
      ctx.beginPath();
      ctx.moveTo(hx - ux * from, hy - uy * from);
      ctx.lineTo(hx - ux * to, hy - uy * to);
      ctx.stroke();
    }
    ctx.globalAlpha = fade;
    ctx.drawImage(headGlow, hx - HEAD, hy - HEAD, HEAD * 2, HEAD * 2);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(hx, hy, 2.3, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

let last = performance.now();
function frame(now) {
  const dt = Math.min((now - last) / 1000, 0.05) * MOTION;
  last = now;
  step(dt);
  draw();
  requestAnimationFrame(frame);
}

build();
requestAnimationFrame(frame);
window.addEventListener('resize', build);
