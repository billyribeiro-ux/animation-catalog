/**
 * Swarm motes gather photo. Seven thousand glowing motes ride slow, loop-periodic orbits in
 * the dark, then land one by one — each flight keyed to its own departure time — until every
 * mote sits on a pixel of the sampled photograph. They hold, breathing, then lift back into
 * the swarm. Every position is a pure function of the loop clock, so the sequence loops and
 * warm-starts without state.
 */

// --- Tunables ---------------------------------------------------------------------------------
const MOTES = 7000;
const GRID_COLS = 112; // landing grid across the print
const GRID_ROWS = 63; // landing grid down the print
const GATHER = 4.6; // seconds of assembly
const HOLD = 3.0; // seconds the formed photograph holds
const RELEASE = 2.2; // seconds of lift-off
const SWARM = 2.6; // seconds of pure swarm before the next gather
const FLIGHT = 1.25; // each mote's own flight time
const WARMUP = 1.3; // seconds of progress already elapsed on load
const CANVAS_SCALE = 0.5; // the scene renders at half resolution and CSS scales it up
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('[data-hero]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const coherenceEl = document.querySelector('[data-coherence]');
const IMAGE = '/assets/abstract-08.jpg';
const LOOP = GATHER + HOLD + RELEASE + SWARM;
const STAGGER = GATHER - FLIGHT;
const TAU = Math.PI * 2;

let W = 1;
let H = 1;
let rect = { x: 0, y: 0, w: 1, h: 1 };
let motes = [];
let glow = null;
const pad = (n) => String(n).padStart(2, '0');
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const ease = (u) => {
  const t = clamp01(u);
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
};

let seed = 23;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

function makeGlow() {
  glow = document.createElement('canvas');
  glow.width = 32;
  glow.height = 32;
  const gctx = glow.getContext('2d');
  const grad = gctx.createRadialGradient(16, 16, 0, 16, 16, 16);
  grad.addColorStop(0, 'rgba(255, 226, 178, 0.9)');
  grad.addColorStop(0.4, 'rgba(255, 204, 130, 0.28)');
  grad.addColorStop(1, 'rgba(255, 204, 130, 0)');
  gctx.fillStyle = grad;
  gctx.fillRect(0, 0, 32, 32);
}

function layout() {
  W = Math.max(1, window.innerWidth);
  H = Math.max(1, window.innerHeight);
  canvas.width = Math.round(W * CANVAS_SCALE);
  canvas.height = Math.round(H * CANVAS_SCALE);
  ctx.setTransform(CANVAS_SCALE, 0, 0, CANVAS_SCALE, 0, 0);
  const w = Math.min(W * 0.56, H * 0.72 * 1.6);
  // keep the print clear of the copy column on the left
  const x = Math.min(Math.max((W - w) / 2, W * 0.375), W - w - W * 0.05);
  rect = { x, y: (H - w / 1.6) / 2, w, h: w / 1.6 };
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
  motes = [];
  const count = Math.min(MOTES, GRID_COLS * GRID_ROWS);
  for (let i = 0; i < count; i++) {
    const col = i % GRID_COLS;
    const row = Math.floor(i / GRID_COLS);
    const j = (row * GRID_COLS + col) * 4;
    const r = Math.min(255, Math.round(data[j] * 1.3 + 18));
    const g = Math.min(255, Math.round(data[j + 1] * 1.3 + 18));
    const b = Math.min(255, Math.round(data[j + 2] * 1.3 + 18));
    motes.push({
      tx: rect.x + ((col + 0.5) * rect.w) / GRID_COLS,
      ty: rect.y + ((row + 0.5) * rect.h) / GRID_ROWS,
      color: `rgb(${r},${g},${b})`,
      cxA: W * (0.1 + 0.8 * rand()),
      cyA: H * (0.08 + 0.84 * rand()),
      R1: 30 + 170 * rand(),
      R2: 24 + 140 * rand(),
      w1: (2 + Math.floor(rand() * 5)) * (TAU / LOOP),
      w2: (2 + Math.floor(rand() * 5)) * (TAU / LOOP),
      ph1: rand() * TAU,
      ph2: rand() * TAU,
      tg: rand() * STAGGER,
      tr: rand() * (RELEASE - FLIGHT),
      hot: rand() < 0.25,
    });
  }
}

function swarmPos(m, t) {
  return [m.cxA + Math.sin(t * m.w1 + m.ph1) * m.R1, m.cyA + Math.cos(t * m.w2 + m.ph2) * m.R2];
}

let formedLast = 0;

function draw(t) {
  ctx.clearRect(0, 0, W, H);
  // a faint print surfaces underneath as the motes land
  ctx.globalAlpha = 0.24 * formedLast;
  ctx.drawImage(img, rect.x, rect.y, rect.w, rect.h);
  ctx.globalCompositeOperation = 'lighter';
  let landed = 0;
  for (const m of motes) {
    let x;
    let y;
    let bright;
    let size;
    const sx = swarmPos(m, t);
    if (t < GATHER) {
      const u = clamp01((t - m.tg) / FLIGHT);
      const e = ease(u);
      x = sx[0] + (m.tx - sx[0]) * e;
      y = sx[1] + (m.ty - sx[1]) * e;
      if (u < 1) {
        bright = 1.35;
        size = 3;
      } else {
        landed++;
        const s = t - m.tg - FLIGHT;
        const wob = Math.exp(-3 * s) * 1.4;
        x += Math.sin(t * 9 + m.ph1) * wob;
        y += Math.cos(t * 8 + m.ph2) * wob;
        bright = 0.85 + 0.15 * Math.sin(t * 2.1 + m.ph1);
        size = 2.2;
      }
    } else if (t < GATHER + HOLD) {
      landed++;
      x = m.tx + Math.sin(t * 2.5 + m.ph1) * 0.6;
      y = m.ty + Math.cos(t * 2.2 + m.ph2) * 0.6;
      bright = 0.85 + 0.15 * Math.sin(t * 2.1 + m.ph1);
      size = 2.2;
    } else if (t < GATHER + HOLD + RELEASE) {
      const u = clamp01((t - GATHER - HOLD - m.tr) / FLIGHT);
      const e = ease(u);
      x = m.tx + (sx[0] - m.tx) * e;
      y = m.ty + (sx[1] - m.ty) * e;
      bright = u > 0 && u < 1 ? 1.4 : 1.0;
      size = u > 0 && u < 1 ? 3 : 2.2;
    } else {
      x = sx[0];
      y = sx[1];
      bright = 1.05 + 0.2 * Math.sin(t * 3 + m.ph2);
      size = 2.8;
    }
    ctx.fillStyle = m.color;
    ctx.globalAlpha = Math.min(1, bright);
    ctx.fillRect(x, y, size, size);
    if (m.hot) {
      ctx.globalAlpha = Math.min(1, bright * 0.4);
      ctx.drawImage(glow, x - 7, y - 7, 14, 14);
    }
  }
  formedLast = landed / motes.length;
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  coherenceEl.textContent = `${pad(Math.round((landed / motes.length) * 100))}%`;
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
