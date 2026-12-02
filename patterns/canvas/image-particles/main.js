/**
 * Image particles. An image is sampled on a small offscreen canvas, one colour per cell of a
 * 96 × 60 grid, and every cell becomes a particle: a dot with a home position, a spring that
 * pulls it back and the colour of the pixel it came from. A click throws the whole grid outward
 * with drag and a little turbulence; then the dots turn home in a wave that starts at the click
 * and swells outward, taking the colours of the next image as they arrive.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const IMAGES = [
  { src: '/assets/abstract-07.jpg', title: 'Circle Study', year: '1972' },
  { src: '/assets/abstract-05.jpg', title: 'Dunes', year: '1984' },
  { src: '/assets/abstract-02.jpg', title: 'Arcs', year: '1968' },
];
const COLS = 96; // sample columns; the row count follows the 16:10 stage
const ROWS = 60;
const LEVELS = 10; // colour levels per channel; every combination shares one dot sprite
const GAP = 0.12; // share of a cell left between dots at rest
const SMALL = 0.46; // dot size in flight, as a share of its size at rest
const NEAR = 150; // px from home over which a returning dot swells back to full size
const SPEED = [360, 1150]; // px/s: slowest and fastest fragment at the burst
const DRAG = 2.4; // air drag on flying fragments, per second
const TURBULENCE = 2200; // px/s²: swirl that keeps the cloud alive
const HOLD = 0.45; // seconds the cloud drifts before the first fragments turn home
const STAGGER = 0.4; // seconds between the first and the last fragment turning home
const PULL = 58; // spring pulling a fragment home, per s²
const DAMPING = 11; // how fast a returning fragment loses speed, per second
const RAMP = 0.35; // seconds over which the pull reaches full strength
const SETTLE = 1.5; // seconds after the last turn before the grid is snapped still
const DPR_CAP = 1.5;
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const COUNT = COLS * ROWS;
const MAX_LEVEL = LEVELS - 1;
const hero = document.querySelector('.hero');
const work = document.querySelector('[data-work]');
const canvas = document.querySelector('[data-canvas]');
const caption = document.querySelector('.caption');
const indexEl = document.querySelector('[data-index]');
const titleEl = document.querySelector('[data-title]');
const yearEl = document.querySelector('[data-year]');
const ctx = canvas.getContext('2d');

const clamp01 = (value) => (value < 0 ? 0 : value > 1 ? 1 : value);
const BINS = LEVELS ** 3;
const binOf = (r, g, b) =>
  Math.round((r * MAX_LEVEL) / 255) * LEVELS * LEVELS +
  Math.round((g * MAX_LEVEL) / 255) * LEVELS +
  Math.round((b * MAX_LEVEL) / 255);

// Gradient noise in [-1, 1]: hashed lattice gradients joined by a quintic curve.
const GRAD = new Float32Array(512);
for (let index = 0; index < 256; index++) {
  const angle = (index / 256) * TAU;
  GRAD[index * 2] = Math.cos(angle);
  GRAD[index * 2 + 1] = Math.sin(angle);
}
const lattice = (x, y) => {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) & 255;
};
function noise(x, y) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * xf * (xf * (xf * 6 - 15) + 10);
  const v = yf * yf * yf * (yf * (yf * 6 - 15) + 10);
  let k = lattice(xi, yi) * 2;
  const a = GRAD[k] * xf + GRAD[k + 1] * yf;
  const c = GRAD[k] * xf + GRAD[k + 1] * (yf - 1);
  k = lattice(xi + 1, yi) * 2;
  const b = GRAD[k] * (xf - 1) + GRAD[k + 1] * yf;
  const d = GRAD[k] * (xf - 1) + GRAD[k + 1] * (yf - 1);
  const top = a + (b - a) * u;
  return top + (c + (d - c) * u - top) * v;
}

const homeX = new Float32Array(COUNT);
const homeY = new Float32Array(COUNT);
const x = new Float32Array(COUNT);
const y = new Float32Array(COUNT);
const velX = new Float32Array(COUNT);
const velY = new Float32Array(COUNT);
const start = new Float32Array(COUNT);
const red = new Uint8Array(COUNT);
const green = new Uint8Array(COUNT);
const blue = new Uint8Array(COUNT);
const nextRed = new Uint8Array(COUNT);
const nextGreen = new Uint8Array(COUNT);
const nextBlue = new Uint8Array(COUNT);

let W = 1;
let H = 1;
let dpr = 1;
let rest = 1;
let sprites = [];
let sides = [];
let current = 0;
let flying = false;
let age = 0;
let last = 0;

// The image is read at grid resolution, never at full size.
const sample = document.createElement('canvas');
sample.width = COLS;
sample.height = ROWS;
const sampleCtx = sample.getContext('2d', { willReadFrequently: true });

function read(image) {
  const box = COLS / ROWS;
  const shape = image.naturalWidth / image.naturalHeight;
  let sw = image.naturalWidth;
  let sh = image.naturalHeight;
  let ox = 0;
  let oy = 0;
  if (shape > box) {
    sw = sh * box;
    ox = (image.naturalWidth - sw) / 2;
  } else {
    sh = sw / box;
    oy = (image.naturalHeight - sh) / 2;
  }
  sampleCtx.clearRect(0, 0, COLS, ROWS);
  sampleCtx.drawImage(image, ox, oy, sw, sh, 0, 0, COLS, ROWS);
  return sampleCtx.getImageData(0, 0, COLS, ROWS).data;
}

const load = (url) =>
  new Promise((resolve) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = url;
  });

const images = await Promise.all(IMAGES.map((item) => load(item.src)));
const samples = images.map((image) => (image ? read(image) : null));

// Each bin takes the average colour of the pixels that fall in it, so flat areas of an artwork
// keep their true hue instead of snapping to a cube of fixed levels.
const palette = [];
{
  const sum = new Float64Array(BINS * 3);
  const seen = new Uint32Array(BINS);
  for (const data of samples) {
    if (!data) continue;
    for (let at = 0; at < data.length; at += 4) {
      const bin = binOf(data[at], data[at + 1], data[at + 2]);
      sum[bin * 3] += data[at];
      sum[bin * 3 + 1] += data[at + 1];
      sum[bin * 3 + 2] += data[at + 2];
      seen[bin]++;
    }
  }
  for (let bin = 0; bin < BINS; bin++) {
    if (seen[bin]) {
      palette[bin] = [Math.round(sum[bin * 3] / seen[bin]), Math.round(sum[bin * 3 + 1] / seen[bin]), Math.round(sum[bin * 3 + 2] / seen[bin])];
    } else {
      palette[bin] = [0, 1, 2].map((channel) => Math.round((((bin / LEVELS ** (2 - channel)) | 0) % LEVELS) * (255 / MAX_LEVEL)));
    }
  }
}

function makeSprite(bin) {
  const size = Math.max(4, Math.ceil(rest * dpr) + 2);
  const dot = document.createElement('canvas');
  dot.width = size;
  dot.height = size;
  const painter = dot.getContext('2d');
  painter.fillStyle = `rgb(${palette[bin].join(', ')})`;
  painter.beginPath();
  painter.arc(size / 2, size / 2, size / 2 - 1, 0, TAU);
  painter.fill();
  sides[bin] = size / dpr;
  return dot;
}

function draw() {
  ctx.clearRect(0, 0, W, H);
  for (let at = 0; at < COUNT; at++) {
    let r = red[at];
    let g = green[at];
    let b = blue[at];
    let size = 1;
    if (flying) {
      const mix = clamp01((age - start[at] + 0.25) / 0.5);
      r += (nextRed[at] - r) * mix;
      g += (nextGreen[at] - g) * mix;
      b += (nextBlue[at] - b) * mix;
      const dx = homeX[at] - x[at];
      const dy = homeY[at] - y[at];
      const near = 1 - Math.min(1, Math.sqrt(dx * dx + dy * dy) / NEAR);
      size = SMALL + (1 - SMALL) * near * near;
    }
    const bin = binOf(r, g, b);
    if (!sides[bin]) sprites[bin] = makeSprite(bin);
    const side = sides[bin] * size;
    ctx.drawImage(sprites[bin], x[at] - side / 2, y[at] - side / 2, side, side);
  }
}

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  dpr = Math.min(window.devicePixelRatio || 1, DPR_CAP);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const box = work.getBoundingClientRect();
  const origin = hero.getBoundingClientRect();
  const cell = box.width / COLS;
  rest = cell * (1 - GAP);
  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) {
      const at = row * COLS + col;
      homeX[at] = box.left - origin.left + (col + 0.5) * cell;
      homeY[at] = box.top - origin.top + (row + 0.5) * cell;
    }
  }
  sprites = [];
  sides = [];
  if (!flying) {
    x.set(homeX);
    y.set(homeY);
    draw();
  }
}

function step(dt) {
  const drag = Math.exp(-DRAG * dt);
  for (let at = 0; at < COUNT; at++) {
    const local = age - start[at];
    let ux = velX[at] * drag;
    let uy = velY[at] * drag;
    if (local > 0) {
      // Turned home: a spring whose strength ramps in, so the return starts as a drift.
      const ramp = Math.min(1, local / RAMP);
      const pull = PULL * ramp * ramp * dt;
      ux += (homeX[at] - x[at]) * pull;
      uy += (homeY[at] - y[at]) * pull;
      const calm = Math.exp(-DAMPING * ramp * dt);
      ux *= calm;
      uy *= calm;
    } else {
      // Still adrift: turbulence keeps the cloud turning over.
      const strength = TURBULENCE * dt;
      ux += noise(x[at] * 0.006 + age * 0.5, y[at] * 0.006) * strength;
      uy += noise(x[at] * 0.006 + 31.7, y[at] * 0.006 - age * 0.5 + 12.9) * strength;
    }
    velX[at] = ux;
    velY[at] = uy;
    x[at] += ux * dt;
    y[at] += uy * dt;
  }
}

function tick(now) {
  if (!flying) return;
  // Fixed sub-steps: the flight keeps wall-clock time even when a frame is slow to draw.
  let pending = Math.min(0.3, (now - last) / 1000);
  last = now;
  while (pending > 0) {
    const dt = Math.min(pending, 1 / 60);
    step(dt);
    age += dt;
    pending -= dt;
  }
  draw();
  if (age < HOLD + STAGGER + SETTLE) {
    requestAnimationFrame(tick);
    return;
  }
  // Everything is home: snap the grid still and stop drawing until the next click.
  flying = false;
  for (let at = 0; at < COUNT; at++) {
    x[at] = homeX[at];
    y[at] = homeY[at];
    red[at] = nextRed[at];
    green[at] = nextGreen[at];
    blue[at] = nextBlue[at];
  }
  draw();
}

function dissolve(originX, originY) {
  if (flying) return;
  flying = true;
  age = 0;
  current = (current + 1) % IMAGES.length;
  const data = samples[current];
  let far = 1;
  for (let at = 0; at < COUNT; at++) {
    far = Math.max(far, Math.hypot(homeX[at] - originX, homeY[at] - originY));
  }
  for (let at = 0; at < COUNT; at++) {
    const dx = homeX[at] - originX;
    const dy = homeY[at] - originY;
    if (data) {
      nextRed[at] = data[at * 4];
      nextGreen[at] = data[at * 4 + 1];
      nextBlue[at] = data[at * 4 + 2];
    } else {
      nextRed[at] = red[at];
      nextGreen[at] = green[at];
      nextBlue[at] = blue[at];
    }
    // The wave: dots near the click turn home first, the far ones follow.
    start[at] = HOLD + (Math.hypot(dx, dy) / far) * STAGGER;
    const heading = Math.atan2(dy, dx) + (Math.random() - 0.5) * 1.3;
    const speed = SPEED[0] + (SPEED[1] - SPEED[0]) * Math.random() ** 1.5;
    velX[at] = Math.cos(heading) * speed + (Math.random() - 0.5) * 140;
    velY[at] = Math.sin(heading) * speed + (Math.random() - 0.5) * 140;
  }
  last = performance.now();
  requestAnimationFrame(tick);

  const next = IMAGES[current];
  gsap
    .timeline()
    .to(caption, { autoAlpha: 0, y: -6, duration: 0.25, ease: 'power2.in' })
    .add(() => {
      indexEl.textContent = String(current + 1).padStart(2, '0');
      titleEl.textContent = next.title;
      yearEl.textContent = next.year;
    })
    .to(caption, { autoAlpha: 1, y: 0, duration: 0.5, ease: 'power3.out' }, 1.05);
}

function scatter(event) {
  const rect = canvas.getBoundingClientRect();
  dissolve(event.clientX - rect.left, event.clientY - rect.top);
}

work.addEventListener('click', scatter);
work.addEventListener('keydown', (event) => {
  if (event.key !== 'Enter' && event.key !== ' ') return;
  event.preventDefault();
  const box = work.getBoundingClientRect();
  const rect = canvas.getBoundingClientRect();
  dissolve(box.left - rect.left + box.width / 2, box.top - rect.top + box.height / 2);
});

if (samples[0]) {
  for (let at = 0; at < COUNT; at++) {
    red[at] = samples[0][at * 4];
    green[at] = samples[0][at * 4 + 1];
    blue[at] = samples[0][at * 4 + 2];
    nextRed[at] = red[at];
    nextGreen[at] = green[at];
    nextBlue[at] = blue[at];
  }
}
layout();
window.addEventListener('resize', layout);

gsap.from('.intro > *', { autoAlpha: 0, y: 20, duration: 0.9, stagger: 0.08, ease: 'power3.out' });
gsap.from('.plate', { autoAlpha: 0, y: 16, duration: 1, ease: 'power3.out' });
