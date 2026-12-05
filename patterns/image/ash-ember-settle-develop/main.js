/**
 * Ash ember settle develop. Nine thousand embers — one per sampled pixel of the print —
 * breathe in the dark as deep red sparks. A develop wave sweeps left to right across the
 * plate: each ember brightens, drifts the last few pixels to its grain and takes on the
 * photograph's colour while the print itself surfaces underneath. After a hold the print
 * re-ashes and the cycle begins again. Everything is a pure function of the loop clock.
 */

// --- Tunables ---------------------------------------------------------------------------------
const GRID_COLS = 120; // sample grid across
const GRID_ROWS = 75; // sample grid down
const DEVELOP = 8.0; // seconds the develop wave takes
const WAVE = 6.0; // how many seconds of wave spread across the width
const HOLD = 3.2; // seconds the developed print holds
const REGRESS = 3.6; // seconds to fade back into embers
const IDLE = 2.4; // seconds of pure ember field before redeveloping
const WARMUP = 0.5; // seconds of progress already elapsed on load
const SWAY = 16; // px radius of the ember's resting scatter
const CANVAS_SCALE = 0.5; // rendered at half resolution, CSS scales it up
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const clockEl = document.querySelector('[data-clock]');
const devEl = document.querySelector('[data-dev]');
const IMAGE = '/assets/abstract-02.jpg';
const LOOP = DEVELOP + HOLD + REGRESS + IDLE;

let W = 1;
let H = 1;
let rect = { x: 0, y: 0, w: 1, h: 1 };
let embers = [];
let glow = null;

let seed = 77;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

function makeGlow() {
  glow = document.createElement('canvas');
  glow.width = 32;
  glow.height = 32;
  const gctx = glow.getContext('2d');
  const grad = gctx.createRadialGradient(16, 16, 0, 16, 16, 16);
  grad.addColorStop(0, 'rgba(255, 138, 52, 0.85)');
  grad.addColorStop(0.4, 'rgba(214, 72, 18, 0.22)');
  grad.addColorStop(1, 'rgba(214, 72, 18, 0)');
  gctx.fillStyle = grad;
  gctx.fillRect(0, 0, 32, 32);
}

function layout() {
  W = Math.max(1, window.innerWidth);
  H = Math.max(1, window.innerHeight);
  canvas.width = Math.round(W * CANVAS_SCALE);
  canvas.height = Math.round(H * CANVAS_SCALE);
  ctx.setTransform(CANVAS_SCALE, 0, 0, CANVAS_SCALE, 0, 0);
  // Anchor the plate to the right of the copy column so the developed print
  // never slides underneath the headline or lede.
  const leftEdge = W * 0.06 + 448; // copy column ends around here
  const w = Math.min(W * 0.52, H * 0.72 * 1.6, W - leftEdge - W * 0.05);
  rect = { x: W - W * 0.05 - w, y: (H - w / 1.6) / 2, w, h: w / 1.6 };
  if (!glow) makeGlow();
}

function build() {
  layout();
  const off = document.createElement('canvas');
  off.width = GRID_COLS;
  off.height = GRID_ROWS;
  const octx = off.getContext('2d', { willReadFrequently: true });
  octx.drawImage(img, 0, 0, GRID_COLS, GRID_ROWS);
  const data = octx.getImageData(0, 0, GRID_COLS, GRID_ROWS).data;
  embers = [];
  for (let row = 0; row < GRID_ROWS; row++) {
    for (let col = 0; col < GRID_COLS; col++) {
      const i = row * GRID_COLS + col;
      const hx = rect.x + ((col + 0.5) * rect.w) / GRID_COLS;
      const hy = rect.y + ((row + 0.5) * rect.h) / GRID_ROWS;
      const angle = rand() * Math.PI * 2;
      const dist = SWAY * (0.35 + rand() * 0.65);
      embers.push({
        hx,
        hy,
        ox: Math.cos(angle) * dist,
        oy: Math.sin(angle) * dist * 0.75,
        ph: rand() * Math.PI * 2,
        hot: rand() < 0.15,
        devAt: ((hx - rect.x) / rect.w) * WAVE + rand() * 1.5 + 0.8,
        r: data[i * 4],
        g: data[i * 4 + 1],
        b: data[i * 4 + 2],
      });
    }
  }
}

function draw(t) {
  const rl = smooth(DEVELOP + HOLD, DEVELOP + HOLD + REGRESS, t);
  const devFrac = smooth(0.9, WAVE + 3.3, t) * (1 - rl);
  ctx.clearRect(0, 0, W, H);
  // the print surfaces underneath as development proceeds
  ctx.globalAlpha = devFrac * 0.88;
  ctx.drawImage(img, rect.x, rect.y, rect.w, rect.h);
  ctx.globalCompositeOperation = 'lighter';
  const exposure = 0.5 + 0.5 * smooth(0.5, WAVE + 2.5, t);
  for (const m of embers) {
    const dl = smooth(m.devAt, m.devAt + 1.5, t);
    const s = dl * (1 - rl);
    const k = s * 0.92;
    const b = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(t * 2.3 + m.ph));
    const x = m.hx + m.ox * (1 - s);
    const y = m.hy + m.oy * (1 - s);
    const er = 122 + 133 * b;
    const eg = 29 + 150 * b;
    const eb = 8 + 63 * b;
    const r = er + (m.r * exposure - er) * k;
    const g = eg + (m.g * exposure - eg) * k;
    const bl = eb + (m.b * exposure - eb) * k;
    const size = 2 + s;
    ctx.fillStyle = `rgb(${r | 0},${g | 0},${bl | 0})`;
    ctx.globalAlpha = 0.85 * b * (1 - k) + 0.42 * k;
    ctx.fillRect(x, y, size, size);
    if (m.hot) {
      ctx.globalAlpha = Math.min(1, b * 0.5 * (1 - s * 0.6));
      ctx.drawImage(glow, x - 6, y - 6, 12, 12);
    }
  }
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  const clock = t.toFixed(1).padStart(4, '0');
  clockEl.textContent = `${clock}s`;
  devEl.textContent = `${String(Math.round(devFrac * 100)).padStart(3, '0')}%`;
}

layout();
window.addEventListener('resize', () => {
  if (img) build();
});

let img = null;
const image = new Image();
image.src = IMAGE;
image.onload = () => {
  img = image;
  build();
};

let last = 0;
function tick(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (img) draw((now / 1000 + WARMUP) % LOOP);
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
