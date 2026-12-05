/**
 * Leaves stirred by the pointer. Fallen autumn leaves lie scattered on the ground; pointer
 * motion within a radius pushes them radially and swirls them tangentially around the
 * gesture, lifting them into a tumbling eddy (height draws them up, scales them and softens
 * their shadow). Gravity settles each leaf back to rest with a final rotation, and a soft
 * ambient breeze occasionally breathes through so the floor never looks frozen.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LEAF_COUNT = 150;
const STIR_RADIUS = 200; // px reach of the pointer's eddy
const DRAG_PUSH = 0.8; // how much of the pointer velocity the leaves inherit
const SWIRL = 0.75; // tangential share of the stir
const PUSH = 0.45; // radial-out share of the stir
const LIFT_GAIN = 0.0032; // height gained per (px/s of sweep) per second
const SETTLE = 0.38; // height lost per second, roughly
const BREEZE_EVERY = 5; // seconds between soft background gusts
// ---------------------------------------------------------------------------------------------

const PALETTE = ['#c26d2b', '#a8431f', '#d99a35', '#8a5a24', '#b8562e', '#6e4a1f', '#c78e4a', '#d8c39a'];

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const adriftEl = document.querySelector('[data-adrift]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1;
let H = 1;
const bg = document.createElement('canvas');
const bgCtx = bg.getContext('2d');
const leaves = [];
let breeze = null;
let breezeT = 1.5;
let lastAdriftShown = -1;

let px = -9999;
let py = -9999;
let pvx = 0;
let pvy = 0;
let lastPX = 0;
let lastPY = 0;
let lastPT = -1;

function paintBackground() {
  bg.width = Math.round(W * DPR);
  bg.height = Math.round(H * DPR);
  const g = bgCtx;
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  g.fillStyle = '#191009';
  g.fillRect(0, 0, W, H);
  const pool = g.createRadialGradient(W * 0.5, H * 0.28, 40, W * 0.5, H * 0.4, Math.max(W, H) * 0.75);
  pool.addColorStop(0, 'rgba(120, 74, 34, 0.34)');
  pool.addColorStop(0.55, 'rgba(70, 42, 20, 0.16)');
  pool.addColorStop(1, 'rgba(0, 0, 0, 0)');
  g.fillStyle = pool;
  g.fillRect(0, 0, W, H);
  let seed = 31;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  g.strokeStyle = 'rgba(58, 36, 18, 0.5)';
  g.lineWidth = 1;
  for (let i = 0; i < 10; i++) {
    const y = H * (0.2 + i * 0.082) + rnd() * 14;
    g.beginPath();
    g.moveTo(0, y);
    g.bezierCurveTo(W * 0.3, y + (rnd() - 0.5) * 24, W * 0.7, y + (rnd() - 0.5) * 24, W, y);
    g.stroke();
  }
}

function makeLeaf() {
  return {
    x: W * (0.04 + Math.random() * 0.92),
    y: H * (0.16 + 0.78 * Math.pow(Math.random(), 0.82)),
    ang: Math.random() * Math.PI * 2,
    spin: 0,
    vx: 0,
    vy: 0,
    h: 0,
    s: 8.5 + Math.random() * 7.5,
    k: 0.42 + Math.random() * 0.2,
    col: PALETTE[(Math.random() * PALETTE.length) | 0],
    phase: Math.random() * Math.PI * 2,
  };
}

function layout() {
  W = Math.max(1, stage.clientWidth);
  H = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  paintBackground();
}

stage.addEventListener('pointermove', (e) => {
  const r = stage.getBoundingClientRect();
  const x = e.clientX - r.left;
  const y = e.clientY - r.top;
  const now = e.timeStamp;
  if (lastPT > 0) {
    const dt = Math.max(6, now - lastPT);
    pvx += (((x - lastPX) / dt) * 1000 - pvx) * 0.45;
    pvy += (((y - lastPY) / dt) * 1000 - pvy) * 0.45;
  }
  lastPX = x;
  lastPY = y;
  lastPT = now;
  px = x;
  py = y;
});
stage.addEventListener('pointerleave', () => {
  px = -9999;
  py = -9999;
});

window.addEventListener('resize', layout);
layout();
for (let i = 0; i < LEAF_COUNT; i++) leaves.push(makeLeaf());

function stepLeaves(dt) {
  const pm = Math.hypot(pvx, pvy);
  const decayV = Math.exp(-2.6 * dt);
  for (const l of leaves) {
    if (pm > 20) {
      const dx = l.x - px;
      const dy = l.y - py;
      const d = Math.hypot(dx, dy);
      if (d < STIR_RADIUS && d > 0.001) {
        const f = 1 - d / STIR_RADIUS;
        const ff = f * f;
        const inv = 1 / d;
        const ox = dx * inv;
        const oy = dy * inv;
        const tx = -oy;
        const ty = ox;
        l.vx += (pvx * DRAG_PUSH + (ox * PUSH + tx * SWIRL) * pm) * ff * 3.0 * dt;
        l.vy += (pvy * DRAG_PUSH + (oy * PUSH + ty * SWIRL) * pm) * ff * 3.0 * dt;
        l.h = Math.min(1, l.h + pm * ff * LIFT_GAIN * dt);
        l.spin += (Math.random() - 0.5) * 2 * ff * pm * 0.004 * dt;
      }
    }
    if (l.h > 0.001) {
      l.h = Math.max(0, l.h - SETTLE * dt * (0.6 + 0.4 * l.h));
    }
    l.vx *= decayV;
    l.vy *= decayV;
    l.x = Math.min(W - 6, Math.max(6, l.x + l.vx * dt));
    l.y = Math.min(H - 6, Math.max(6, l.y + l.vy * dt));
    l.ang += l.spin * dt;
    l.spin *= Math.exp(-1.8 * dt);
  }
}

function stepBreeze(dt) {
  breezeT -= dt;
  if (breezeT <= 0 && !breeze) {
    breeze = { x: W * (0.15 + Math.random() * 0.7), y: H * (0.3 + Math.random() * 0.5), age: 0 };
    breezeT = BREEZE_EVERY + Math.random() * 3;
  }
  if (!breeze) return;
  breeze.age += dt;
  const r = breeze.age * 260;
  for (const l of leaves) {
    const d = Math.hypot(l.x - breeze.x, l.y - breeze.y);
    const band = Math.abs(d - r);
    if (band < 60 && d > 0.001) {
      const f = 1 - band / 60;
      l.h = Math.min(1, l.h + f * 0.8 * dt);
      const inv = 1 / d;
      l.vx += (l.x - breeze.x) * inv * 70 * f * dt;
      l.vy += (l.y - breeze.y) * inv * 70 * f * dt;
      l.spin += (Math.random() - 0.5) * 5 * f * dt;
    }
  }
  if (breeze.age > 2.2) breeze = null;
}

function drawLeaf(l, t) {
  const lift = l.h;
  const s = l.s * (1 + lift * 1.4);
  ctx.globalAlpha = 0.35 * (1 - lift * 0.65);
  ctx.fillStyle = '#0c0805';
  ctx.beginPath();
  ctx.ellipse(l.x + lift * 16, l.y + lift * 10, s * 1.02, s * 0.42, l.ang, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.save();
  ctx.translate(l.x, l.y - lift * 92);
  const rest = lift < 0.03 ? Math.sin(t * 1.6 + l.phase) * 0.05 : 0;
  ctx.rotate(l.ang + rest);
  ctx.fillStyle = l.col;
  ctx.beginPath();
  ctx.moveTo(-s, 0);
  ctx.quadraticCurveTo(0, -s * l.k, s, 0);
  ctx.quadraticCurveTo(0, s * l.k, -s, 0);
  ctx.fill();
  ctx.strokeStyle = 'rgba(20, 10, 4, 0.4)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-s * 0.82, 0);
  ctx.lineTo(s * 0.82, 0);
  ctx.stroke();
  ctx.restore();
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const t = now / 1000;
  const windFade = Math.exp(-6 * dt);
  pvx *= windFade;
  pvy *= windFade;

  stepLeaves(dt);
  stepBreeze(dt);

  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(bg, 0, 0, W, H);
  let adrift = 0;
  for (const l of leaves) {
    if (l.h > 0.04) adrift++;
    drawLeaf(l, t);
  }
  if (adrift !== lastAdriftShown) {
    adriftEl.textContent = String(adrift).padStart(2, '0');
    lastAdriftShown = adrift;
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
