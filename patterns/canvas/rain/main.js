/**
 * Rain. Drops fall in three depth bands; the near ones are longer, thicker and faster and
 * each drop is one line segment, so a whole band is a single stroked path. When a drop
 * reaches the ground line it is recycled and leaves a splash: a widening elliptical ripple
 * and, for the nearest drops, a few droplets that hop up and fall back.
 */

// --- Tunables ---------------------------------------------------------------------------------
const DROPS = [170, 210, 90]; // drops per band: far, mid, near
const SPEED = [
  [560, 700],
  [880, 1040],
  [1240, 1420],
]; // px/s per band
const LENGTH = [
  [11, 16],
  [22, 32],
  [40, 58],
]; // px per band
const LINE_WIDTH = [1, 1.4, 2]; // px per band
const ALPHA = [0.26, 0.46, 0.8]; // per band
const SLANT = 0.17; // horizontal drift per px of fall; streaks lean with it
const GROUND = 0.84; // share of the height where drops land
const SPLASH_LIFE = 0.55; // seconds a ripple lasts
const SPLASH_SIZE = 30; // px: radius a near ripple reaches
const DROPLETS = 3; // droplets thrown by a near drop
const DPR_CAP = 1.5;
// ---------------------------------------------------------------------------------------------

const MOTION = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0.25 : 1;
const TAU = Math.PI * 2;
const STREAK_RGB = ['164, 196, 224', '176, 208, 236', '208, 232, 250'];
const SPLASH_COLOR = 'rgb(196, 228, 250)';
const DROPLET_COLOR = 'rgb(220, 238, 252)';
const DROPLET_LIFE = 0.42;

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const backdrop = document.querySelector('[data-backdrop]');
const paint = backdrop.getContext('2d');

// Seeded generator so the painted backdrop keeps its layout across resizes.
const seeded = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const BANDS = DROPS.length;
const TOTAL = DROPS.reduce((sum, count) => sum + count, 0);
const x = new Float32Array(TOTAL);
const y = new Float32Array(TOTAL);
const speed = new Float32Array(TOTAL);
const length = new Float32Array(TOTAL);
const band = new Uint8Array(TOTAL);

const MAX_SPLASHES = 120;
const splashX = new Float32Array(MAX_SPLASHES);
const splashAge = new Float32Array(MAX_SPLASHES);
const splashScale = new Float32Array(MAX_SPLASHES);
let splashes = 0;

const MAX_DROPLETS = 240;
const dropX = new Float32Array(MAX_DROPLETS);
const dropY = new Float32Array(MAX_DROPLETS);
const dropVX = new Float32Array(MAX_DROPLETS);
const dropVY = new Float32Array(MAX_DROPLETS);
const dropAge = new Float32Array(MAX_DROPLETS);
let droplets = 0;

let width = 0;
let height = 0;
let dpr = 1;
let groundY = 0;

function respawn(index, initial) {
  x[index] = Math.random() * width * 1.3 - width * 0.15;
  y[index] = initial ? Math.random() * groundY : -length[index] - Math.random() * height * 0.6;
}

function splash(px, scale) {
  if (splashes >= MAX_SPLASHES) return;
  splashX[splashes] = px;
  splashAge[splashes] = 0;
  splashScale[splashes] = scale;
  splashes++;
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
  groundY = height * GROUND;

  let index = 0;
  for (let layer = 0; layer < BANDS; layer++) {
    for (let count = 0; count < DROPS[layer]; count++, index++) {
      band[index] = layer;
      speed[index] = SPEED[layer][0] + Math.random() * (SPEED[layer][1] - SPEED[layer][0]);
      length[index] = LENGTH[layer][0] + Math.random() * (LENGTH[layer][1] - LENGTH[layer][0]);
      respawn(index, true);
    }
  }
  splashes = 0;
  droplets = 0;
  paintBackdrop();
  for (let tick = 0; tick < 60; tick++) step(1 / 60); // fill the ground with ripples
}

function paintBackdrop() {
  const rand = seeded(11);
  const sky = paint.createLinearGradient(0, 0, 0, groundY);
  sky.addColorStop(0, '#0a1119');
  sky.addColorStop(0.8, '#121d29');
  sky.addColorStop(1, '#1b2937');
  paint.fillStyle = sky;
  paint.fillRect(0, 0, width, height);

  // Out-of-focus city lights along the horizon, each with a smear of reflection below.
  const tints = ['240, 184, 96', '207, 227, 245', '127, 200, 232'];
  for (let light = 0; light < 38; light++) {
    const lx = rand() * width;
    const ly = groundY - 8 - rand() * 76;
    const r = 2 + rand() * 6;
    const tint = tints[(rand() * tints.length) | 0];
    const glow = paint.createRadialGradient(lx, ly, 0, lx, ly, r * 2.2);
    glow.addColorStop(0, `rgba(${tint}, ${0.3 + rand() * 0.25})`);
    glow.addColorStop(0.4, `rgba(${tint}, 0.1)`);
    glow.addColorStop(1, `rgba(${tint}, 0)`);
    paint.fillStyle = glow;
    paint.fillRect(lx - r * 2.2, ly - r * 2.2, r * 4.4, r * 4.4);
    paint.fillStyle = `rgba(${tint}, 0.07)`;
    paint.fillRect(lx - r * 0.5, groundY + 2, r, 12 + r * 5);
  }

  const road = paint.createLinearGradient(0, groundY, 0, height);
  road.addColorStop(0, '#0c1219');
  road.addColorStop(1, '#070b10');
  paint.fillStyle = road;
  paint.fillRect(0, groundY, width, height - groundY);
  paint.fillStyle = 'rgba(176, 208, 236, 0.2)';
  paint.fillRect(0, groundY, width, 1);
}

function step(dt) {
  for (let index = 0; index < TOTAL; index++) {
    y[index] += speed[index] * dt;
    x[index] += speed[index] * SLANT * dt;
    if (y[index] < groundY) continue;
    const layer = band[index];
    if (layer > 0) {
      splash(x[index], layer === 2 ? 1 : 0.55);
      if (layer === 2) {
        for (let hop = 0; hop < DROPLETS && droplets < MAX_DROPLETS; hop++) {
          dropX[droplets] = x[index];
          dropY[droplets] = groundY + 3;
          dropVX[droplets] = (Math.random() - 0.5) * 150;
          dropVY[droplets] = -(90 + Math.random() * 160);
          dropAge[droplets] = 0;
          droplets++;
        }
      }
    }
    respawn(index, false);
  }

  for (let index = 0; index < splashes; index++) {
    splashAge[index] += dt;
    if (splashAge[index] >= SPLASH_LIFE) {
      splashes--;
      splashX[index] = splashX[splashes];
      splashAge[index] = splashAge[splashes];
      splashScale[index] = splashScale[splashes];
      index--;
    }
  }

  for (let index = 0; index < droplets; index++) {
    dropVY[index] += 900 * dt;
    dropX[index] += dropVX[index] * dt;
    dropY[index] += dropVY[index] * dt;
    dropAge[index] += dt;
    if (dropAge[index] >= DROPLET_LIFE || dropY[index] > groundY + 6) {
      droplets--;
      dropX[index] = dropX[droplets];
      dropY[index] = dropY[droplets];
      dropVX[index] = dropVX[droplets];
      dropVY[index] = dropVY[droplets];
      dropAge[index] = dropAge[droplets];
      index--;
    }
  }
}

function draw() {
  ctx.clearRect(0, 0, width, height);
  ctx.lineCap = 'round';

  for (let layer = 0; layer < BANDS; layer++) {
    ctx.lineWidth = LINE_WIDTH[layer];
    ctx.strokeStyle = `rgba(${STREAK_RGB[layer]}, ${ALPHA[layer]})`;
    ctx.beginPath();
    for (let index = 0; index < TOTAL; index++) {
      if (band[index] !== layer || y[index] > groundY) continue;
      const tail = length[index];
      ctx.moveTo(x[index] - tail * SLANT, y[index] - tail);
      ctx.lineTo(x[index], y[index]);
    }
    ctx.stroke();
  }

  ctx.strokeStyle = SPLASH_COLOR;
  ctx.lineWidth = 1.4;
  for (let index = 0; index < splashes; index++) {
    const t = splashAge[index] / SPLASH_LIFE;
    const scale = splashScale[index];
    const radius = (1 - (1 - t) * (1 - t)) * SPLASH_SIZE * scale + 1;
    const fade = (1 - t) * (1 - t);
    const cy = groundY + 3 * scale;
    ctx.globalAlpha = fade * 0.75;
    ctx.beginPath();
    ctx.ellipse(splashX[index], cy, radius, radius * 0.24, 0, 0, TAU);
    ctx.stroke();
    ctx.globalAlpha = fade * 0.35;
    ctx.beginPath();
    ctx.ellipse(splashX[index], cy, radius * 0.62, radius * 0.15, 0, 0, TAU);
    ctx.stroke();
  }

  ctx.fillStyle = DROPLET_COLOR;
  for (let index = 0; index < droplets; index++) {
    ctx.globalAlpha = 1 - dropAge[index] / DROPLET_LIFE;
    ctx.fillRect(dropX[index] - 0.9, dropY[index] - 0.9, 1.8, 1.8);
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
