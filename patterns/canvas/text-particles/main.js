/**
 * Particle type. The headline is set once on a small offscreen canvas after the fonts are
 * ready, its ink is read back, and every sampled point becomes a particle with a home position.
 * Each particle is a damped spring anchored at home. The pointer pushes nearby particles away
 * and around itself, so the word opens into a crater of orbiting dust that springs back into
 * place when the pointer leaves.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const WORD = 'DUST';
const WEIGHT = 900; // font weight of the sampled headline
const SAMPLE_FONT = 120; // px: size the word is set at on the sampling canvas
const CAP = 0.73; // cap height of the word as a share of its font size; matches the CSS box
const TARGET = 5200; // particles the word is sampled into
const MAX = 6400; // hard cap on particles
const RADIUS = 0.47; // dot radius as a share of the pitch between dots
const INTRO = 90; // px: how far the dots start from home when the word first gathers
const REACH = 150; // px: radius in which the pointer moves particles
const PUSH = 30000; // px/s²: repulsion at the pointer's centre
const SWIRL = 0.7; // share of the push that orbits the pointer instead of leaving it
const PULL = 120; // spring pulling a particle home, per s²
const DAMPING = 5.5; // how quickly particles lose speed, per second; low values overshoot
const TURBULENCE = 9000; // px/s²: jitter while a particle is far from home
const SHADES = ['#f3e2b3', '#e2b56b', '#c88a33'];
const DPR_CAP = 1.5;
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const headline = document.querySelector('[data-headline]');
const readout = document.querySelector('[data-count]');
const ctx = canvas.getContext('2d');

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

const homeX = new Float32Array(MAX);
const homeY = new Float32Array(MAX);
const x = new Float32Array(MAX);
const y = new Float32Array(MAX);
const vx = new Float32Array(MAX);
const vy = new Float32Array(MAX);
const shade = new Uint8Array(MAX);
let count = 0;
let radius = 2;
let side = 4;
let sprites = [];
let W = 1;
let H = 1;

// The word is only ever rasterised at sampling size.
const off = document.createElement('canvas');
const offCtx = off.getContext('2d', { willReadFrequently: true });

await document.fonts.ready;
try {
  await document.fonts.load(`${WEIGHT} ${SAMPLE_FONT}px "Mona Sans Var"`);
} catch {
  // A failed load falls back to the next family in the stack.
}

function sample() {
  const box = headline.getBoundingClientRect();
  const origin = hero.getBoundingClientRect();
  const scale = box.height / CAP / SAMPLE_FONT;
  const font = `${WEIGHT} ${SAMPLE_FONT}px "Mona Sans Var", "Inter Var", sans-serif`;
  offCtx.font = font;
  const width = Math.ceil(offCtx.measureText(WORD).width) + 8;
  off.width = width;
  off.height = Math.ceil(SAMPLE_FONT * 0.95);
  offCtx.font = font;
  offCtx.fillStyle = '#fff';
  offCtx.fillText(WORD, 4, SAMPLE_FONT * 0.8);
  const data = offCtx.getImageData(0, 0, width, off.height).data;

  // The pitch follows the amount of ink, so every word lands near the same particle count.
  let ink = 0;
  for (let at = 3; at < data.length; at += 4) ink += data[at];
  const pitch = Math.max(3.4, Math.sqrt(((ink / 255) * scale * scale) / TARGET));

  count = 0;
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (let gy = pitch * 0.5; gy < off.height * scale && count < MAX; gy += pitch) {
    for (let gx = pitch * 0.5; gx < width * scale && count < MAX; gx += pitch) {
      // Edge pixels join in proportion to their coverage, so outlines stay smooth.
      const alpha = data[(((gy / scale) | 0) * width + ((gx / scale) | 0)) * 4 + 3] || 0;
      if (alpha < 12 || Math.random() * 255 >= alpha) continue;
      const hx = gx + (Math.random() - 0.5) * pitch * 0.7;
      const hy = gy + (Math.random() - 0.5) * pitch * 0.7;
      homeX[count] = hx;
      homeY[count] = hy;
      if (hx < minX) minX = hx;
      if (hx > maxX) maxX = hx;
      if (hy < minY) minY = hy;
      if (hy > maxY) maxY = hy;
      const roll = Math.random();
      shade[count] = roll < 0.6 ? 0 : roll < 0.9 ? 1 : 2;
      count++;
    }
  }

  // Centre the ink on the headline box.
  const cx = box.left - origin.left + box.width / 2 - (minX + maxX) / 2;
  const cy = box.top - origin.top + box.height / 2 - (minY + maxY) / 2;
  for (let at = 0; at < count; at++) {
    homeX[at] += cx;
    homeY[at] += cy;
  }
  radius = pitch * RADIUS;
  readout.textContent = count.toLocaleString('en-US');
}

function build(scatter) {
  for (let at = 0; at < count; at++) {
    x[at] = homeX[at] + (scatter ? (Math.random() - 0.5) * 2 * INTRO : 0);
    y[at] = homeY[at] + (scatter ? (Math.random() - 0.5) * 2 * INTRO : 0);
    vx[at] = 0;
    vy[at] = 0;
  }
}

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, DPR_CAP);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  sample();
  const size = Math.max(4, Math.ceil(radius * 2 * dpr) + 2);
  side = size / dpr;
  sprites = SHADES.map((color) => {
    const dot = document.createElement('canvas');
    dot.width = size;
    dot.height = size;
    const painter = dot.getContext('2d');
    painter.fillStyle = color;
    painter.beginPath();
    painter.arc(size / 2, size / 2, size / 2 - 1, 0, TAU);
    painter.fill();
    return dot;
  });
}

const pointer = { x: 0, y: 0, weight: 0, on: false };
window.addEventListener(
  'pointermove',
  (event) => {
    const rect = canvas.getBoundingClientRect();
    pointer.x = event.clientX - rect.left;
    pointer.y = event.clientY - rect.top;
    pointer.on = true;
  },
  { passive: true },
);
window.addEventListener('pointerout', (event) => {
  if (!event.relatedTarget) pointer.on = false;
});
window.addEventListener('blur', () => {
  pointer.on = false;
});

function draw() {
  ctx.clearRect(0, 0, W, H);
  for (let at = 0; at < count; at++) {
    ctx.drawImage(sprites[shade[at]], x[at] - side / 2, y[at] - side / 2, side, side);
  }
  if (pointer.weight > 0.02) {
    ctx.globalAlpha = 0.8 * pointer.weight;
    ctx.strokeStyle = '#f8e9c6';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(pointer.x, pointer.y, 20, 0, TAU);
    ctx.stroke();
    ctx.fillStyle = '#f8e9c6';
    ctx.beginPath();
    ctx.arc(pointer.x, pointer.y, 2.5, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}

let last = performance.now();
let time = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  time += dt;
  pointer.weight += ((pointer.on ? 1 : 0) - pointer.weight) * (1 - Math.exp(-dt * 6));

  const push = PUSH * pointer.weight;
  const damp = Math.exp(-DAMPING * dt);
  const reach2 = REACH * REACH;
  for (let at = 0; at < count; at++) {
    const ex = homeX[at] - x[at];
    const ey = homeY[at] - y[at];
    let ax = ex * PULL;
    let ay = ey * PULL;
    if (push > 1) {
      const dx = x[at] - pointer.x;
      const dy = y[at] - pointer.y;
      const d2 = dx * dx + dy * dy;
      if (d2 < reach2) {
        const d = Math.sqrt(d2) || 1;
        // Radial push with a tangential share, so the dust orbits instead of only fleeing.
        const force = (push * (1 - d / REACH)) / d;
        ax += (dx - dy * SWIRL) * force;
        ay += (dy + dx * SWIRL) * force;
      }
    }
    // Displaced dust keeps moving a little, like grit in the air.
    const stray = Math.min(1, (ex * ex + ey * ey) / 8100);
    if (stray > 0.002) {
      const strength = TURBULENCE * stray;
      ax += noise(x[at] * 0.02 + time * 0.9, y[at] * 0.02) * strength;
      ay += noise(x[at] * 0.02 + 37.2, y[at] * 0.02 - time * 0.9 + 11.7) * strength;
    }
    vx[at] = (vx[at] + ax * dt) * damp;
    vy[at] = (vy[at] + ay * dt) * damp;
    x[at] += vx[at] * dt;
    y[at] += vy[at] * dt;
  }
  draw();
  requestAnimationFrame(frame);
}

layout();
build(true);
window.addEventListener('resize', () => {
  layout();
  build(false);
  draw();
});

gsap.from('.kicker, .lede, .actions', { autoAlpha: 0, y: 18, duration: 1, stagger: 0.1, ease: 'power3.out' });
requestAnimationFrame(frame);
