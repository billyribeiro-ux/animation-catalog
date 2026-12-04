/**
 * Confetti shred blow exit. A click shreds the current photograph into ~2,300 paper
 * confetti pieces (one per cell of a coarse sample grid, each carrying its own colour),
 * which burst away from the click, catch a gust and flutter off-screen under gravity while
 * the next photograph in the edition scales and fades into the frame.
 */

// --- Tunables ---------------------------------------------------------------------------------
const GRID_COLS = 60; // confetti columns across the print
const GRID_ROWS = 38; // confetti rows down the print
const GUST = 2.2; // outward impulse multiplier from the click point
const WIND = 620; // px/s^2 gust acceleration to the right
const GRAVITY = 640; // px/s^2 downward
const SETTLE = 2.2; // seconds the incoming photograph takes to settle
const FLUTTER = 9.5; // rad/s of the paper flutter
const RECLICK_LOCK = 1.0; // seconds a click is ignored after the previous one
const PHOTOS = ['/assets/abstract-07.jpg', '/assets/abstract-03.jpg', '/assets/abstract-04.jpg'];
const TITLES = ['Orbit study', 'Stripe field', 'Dot lattice'];
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('[data-hero]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const countEl = document.querySelector('[data-count]');
const titleEl = document.querySelector('[data-title]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1;
let H = 1;
let rect = { x: 0, y: 0, w: 1, h: 1 };
let cur = 0;
let age = 10; // seconds since the last shred; large so the first print starts settled
let particles = [];
const imgs = PHOTOS.map((src) => {
  const image = new Image();
  image.src = src;
  return image;
});
const samples = new Array(PHOTOS.length).fill(null);
const pad = (n) => String(n).padStart(2, '0');

function layout() {
  W = Math.max(1, window.innerWidth);
  H = Math.max(1, window.innerHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const w = Math.min(W * 0.52, H * 0.74 * 1.6);
  rect = { x: (W - w) / 2, y: (H - w / 1.6) / 2, w, h: w / 1.6 };
}

function sampleGrid(index) {
  const off = document.createElement('canvas');
  off.width = GRID_COLS;
  off.height = GRID_ROWS;
  const octx = off.getContext('2d', { willReadFrequently: true });
  octx.drawImage(imgs[index], 0, 0, GRID_COLS, GRID_ROWS);
  return octx.getImageData(0, 0, GRID_COLS, GRID_ROWS).data;
}

function shred(clientX, clientY) {
  if (age < RECLICK_LOCK || !imgs[cur].complete) return;
  if (!samples[cur]) samples[cur] = sampleGrid(cur);
  const data = samples[cur];
  const cw = rect.w / GRID_COLS;
  const ch = rect.h / GRID_ROWS;
  particles = [];
  for (let row = 0; row < GRID_ROWS; row++) {
    for (let col = 0; col < GRID_COLS; col++) {
      const x = rect.x + (col + 0.5) * cw;
      const y = rect.y + (row + 0.5) * ch;
      const i = row * GRID_COLS + col;
      particles.push({
        x,
        y,
        w: cw,
        h: ch,
        vx: (x - clientX) * GUST + (Math.random() - 0.5) * 180,
        vy: (y - clientY) * GUST - Math.random() * 240,
        ph: Math.random() * Math.PI * 2,
        color: `rgb(${data[i * 4]},${data[i * 4 + 1]},${data[i * 4 + 2]})`,
      });
    }
  }
  cur = (cur + 1) % PHOTOS.length;
  age = 0;
  countEl.textContent = `${pad(cur + 1)} / ${pad(PHOTOS.length)}`;
  titleEl.textContent = TITLES[cur];
}

const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

function draw(dt) {
  age += dt;
  ctx.clearRect(0, 0, W, H);
  const u = Math.min(1, age / SETTLE);
  const e = 1 - (1 - u) * (1 - u) * (1 - u);
  if (imgs[cur].complete) {
    ctx.globalAlpha = smooth(0.1, 0.7, u);
    ctx.save();
    ctx.translate(rect.x + rect.w / 2, rect.y + rect.h / 2 + (1 - e) * 18);
    ctx.scale(0.952 + 0.048 * e, 0.952 + 0.048 * e);
    ctx.drawImage(imgs[cur], -rect.w / 2, -rect.h / 2, rect.w, rect.h);
    ctx.restore();
  }
  const ramp = Math.min(1, age * 2.5);
  const fade = Math.min(1, Math.max(0, (3.4 - age) / 0.8));
  ctx.globalAlpha = fade;
  for (const q of particles) {
    q.vx += WIND * ramp * dt;
    q.vy += GRAVITY * dt;
    q.x += q.vx * dt;
    q.y += q.vy * dt;
    q.ph += FLUTTER * dt;
    if (q.x > W + 80 || q.y > H + 80) continue;
    const fw = q.w * (0.35 + 0.65 * Math.abs(Math.sin(q.ph)));
    ctx.fillStyle = q.color;
    ctx.fillRect(q.x - fw / 2, q.y - q.h * 0.4, fw, q.h * 0.8);
  }
  ctx.globalAlpha = 1;
}

layout();
window.addEventListener('resize', layout);
hero.addEventListener('click', (event) => shred(event.clientX, event.clientY));

let last = performance.now();
function tick(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  draw(dt);
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
