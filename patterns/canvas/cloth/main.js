/**
 * 2D Verlet cloth. A grid of points joined by short distance constraints hangs from a rod and
 * is pushed by a breeze. Any link stretched past its limit snaps for good, so the pointer,
 * which shoves points aside and slices the threads it crosses, tears real holes that stay torn.
 */

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 46; // points across
const ROWS = 30; // points down, the pinned top row included
const SPACING = 16; // px between threads in a 1280px-wide hero
const GRAVITY = 1600; // px/s²
const WIND = 1100; // px/s² peak sideways push of the breeze
const LIFT = 520; // px/s² upward lift that makes the cloth billow
const DAMPING = 0.985; // velocity kept per step
const ITERATIONS = 3; // constraint passes per step
const TEAR = 2.3; // stretch, as a multiple of the rest length, at which a link snaps
const PUSH_RADIUS = 58; // px around the pointer from which points are shoved
const CUT_RADIUS = 15; // px around the pointer path whose threads are cut
const STEP = 1 / 60; // seconds per simulation step
const WARMUP = 2.4; // seconds simulated before the first frame
const INK = '#1c2b57'; // indigo thread
const INK_LIGHT = '#33477f'; // indigo warp
const ACCENT = '#ff5a1f'; // stripe in the weft
const ACCENT_LIGHT = '#ff7a3d'; // stripe in the warp
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const intact = document.querySelector('[data-intact]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const POINTS = COLS * ROWS;
const HORIZONTAL = (COLS - 1) * ROWS;
const LINKS = HORIZONTAL + COLS * (ROWS - 1);
const x = new Float32Array(POINTS);
const y = new Float32Array(POINTS);
const oldX = new Float32Array(POINTS);
const oldY = new Float32Array(POINTS);
const linkA = new Uint16Array(LINKS);
const linkB = new Uint16Array(LINKS);
const alive = new Uint8Array(LINKS);
for (let row = 0; row < ROWS; row++) {
  for (let col = 0; col < COLS - 1; col++) {
    const link = row * (COLS - 1) + col;
    linkA[link] = row * COLS + col;
    linkB[link] = linkA[link] + 1;
  }
}
for (let row = 0; row < ROWS - 1; row++) {
  for (let col = 0; col < COLS; col++) {
    const link = HORIZONTAL + row * COLS + col;
    linkA[link] = row * COLS + col;
    linkB[link] = linkA[link] + COLS;
  }
}

let width = 0;
let height = 0;
let unit = 1;
let rest = SPACING;
let originX = 0;
let originY = 0;
let simTime = 0;
let torn = 0;
let shownIntact = -1;
const pointer = { x: 0, y: 0, active: false };

function reset() {
  simTime = 0;
  torn = 0;
  alive.fill(1);
  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) {
      const index = row * COLS + col;
      x[index] = originX + col * rest;
      y[index] = originY + row * rest;
      oldX[index] = x[index];
      oldY[index] = y[index];
    }
  }
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  unit = Math.min(width, height) / 720;
  const clothWidth = Math.min(width * 0.58, SPACING * unit * (COLS - 1));
  rest = clothWidth / (COLS - 1);
  originX = width * 0.065;
  originY = height * 0.09;
  reset();
  for (let time = 0; time < WARMUP; time += STEP) step(STEP);
}

function cutAlong(fromX, fromY, toX, toY) {
  const dx = toX - fromX;
  const dy = toY - fromY;
  const lengthSquared = dx * dx + dy * dy || 1;
  const reach = CUT_RADIUS * unit;
  for (let link = 0; link < LINKS; link++) {
    if (!alive[link]) continue;
    const a = linkA[link];
    const b = linkB[link];
    const mx = (x[a] + x[b]) * 0.5;
    const my = (y[a] + y[b]) * 0.5;
    const t = Math.max(0, Math.min(1, ((mx - fromX) * dx + (my - fromY) * dy) / lengthSquared));
    const ex = mx - (fromX + dx * t);
    const ey = my - (fromY + dy * t);
    if (ex * ex + ey * ey < reach * reach) {
      alive[link] = 0;
      torn++;
    }
  }
}

function step(dt) {
  simTime += dt;
  const dtSquared = dt * dt;
  const gust = Math.pow(Math.sin(simTime * 0.62) * 0.5 + 0.5, 2) + 0.1;
  for (let row = 1; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) {
      const index = row * COLS + col;
      const currentX = x[index];
      const currentY = y[index];
      const ax = (Math.sin(simTime * 1.4 + currentY * 0.012 + currentX * 0.005) * 0.45 + 0.7) * WIND * gust * unit;
      const ay = (Math.cos(simTime * 0.9 + currentX * 0.007) * WIND * 0.3 - LIFT) * gust * unit + GRAVITY * unit;
      x[index] = currentX + (currentX - oldX[index]) * DAMPING + ax * dtSquared;
      y[index] = currentY + (currentY - oldY[index]) * DAMPING + ay * dtSquared;
      oldX[index] = currentX;
      oldY[index] = currentY;
    }
  }

  if (pointer.active) {
    const radius = PUSH_RADIUS * unit;
    for (let index = COLS; index < POINTS; index++) {
      const dx = x[index] - pointer.x;
      const dy = y[index] - pointer.y;
      const distance = Math.hypot(dx, dy);
      if (distance >= radius) continue;
      const depth = (radius - distance) * 0.45;
      x[index] += (dx / (distance || 1)) * depth;
      y[index] += (dy / (distance || 1)) * depth;
    }
  }

  const limit = rest * TEAR;
  for (let pass = 0; pass < ITERATIONS; pass++) {
    for (let link = 0; link < LINKS; link++) {
      if (!alive[link]) continue;
      const a = linkA[link];
      const b = linkB[link];
      const dx = x[b] - x[a];
      const dy = y[b] - y[a];
      const distance = Math.sqrt(dx * dx + dy * dy) || 0.0001;
      if (distance > limit) {
        alive[link] = 0;
        torn++;
        continue;
      }
      const slack = (distance - rest) / distance;
      if (a < COLS) {
        x[b] -= dx * slack;
        y[b] -= dy * slack;
      } else {
        x[a] += dx * slack * 0.5;
        y[a] += dy * slack * 0.5;
        x[b] -= dx * slack * 0.5;
        y[b] -= dy * slack * 0.5;
      }
    }
  }
}

// One stroke call per thread colour. kind -1 traces every live link, otherwise 0 and 1 are
// weft (plain and stripe) and 2 and 3 are warp.
function trace(kind) {
  ctx.beginPath();
  for (let link = 0; link < LINKS; link++) {
    if (!alive[link]) continue;
    const a = linkA[link];
    const b = linkB[link];
    if (kind === 0) {
      if (((link / (COLS - 1)) | 0) % 8 === 3) continue;
    } else if (kind === 1) {
      if (((link / (COLS - 1)) | 0) % 8 !== 3) continue;
    } else if (kind === 2) {
      if (link < HORIZONTAL || a % COLS % 8 === 0) continue;
    } else if (kind === 3) {
      if (link < HORIZONTAL || a % COLS % 8 !== 0) continue;
    }
    ctx.moveTo(x[a], y[a]);
    ctx.lineTo(x[b], y[b]);
  }
  ctx.stroke();
}

function draw() {
  ctx.clearRect(0, 0, width, height);
  ctx.lineCap = 'round';

  ctx.save();
  ctx.translate(9 * unit, 13 * unit);
  ctx.lineWidth = 2.6 * unit;
  ctx.strokeStyle = 'rgba(28, 43, 87, 0.13)';
  trace(-1);
  ctx.restore();

  ctx.strokeStyle = INK_LIGHT;
  ctx.lineWidth = 1.7 * unit;
  trace(2);
  ctx.strokeStyle = ACCENT_LIGHT;
  ctx.lineWidth = 1.9 * unit;
  trace(3);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6 * unit;
  trace(0);
  ctx.strokeStyle = ACCENT;
  ctx.lineWidth = 2.8 * unit;
  trace(1);

  // Rod and pins.
  const clothWidth = rest * (COLS - 1);
  ctx.fillStyle = INK;
  ctx.fillRect(originX - 18 * unit, originY - 10 * unit, clothWidth + 36 * unit, 3.5 * unit);
  for (let col = 0; col < COLS; col++) {
    ctx.beginPath();
    ctx.arc(x[col], originY, 3.2 * unit, 0, Math.PI * 2);
    ctx.fill();
  }

  if (shownIntact !== torn) {
    shownIntact = torn;
    intact.textContent = String(Math.round(((LINKS - torn) / LINKS) * 100));
  }
}

hero.addEventListener('pointermove', (event) => {
  const rect = canvas.getBoundingClientRect();
  const nextX = event.clientX - rect.left;
  const nextY = event.clientY - rect.top;
  if (pointer.active) cutAlong(pointer.x, pointer.y, nextX, nextY);
  pointer.x = nextX;
  pointer.y = nextY;
  pointer.active = true;
});
hero.addEventListener('pointerleave', () => {
  pointer.active = false;
});
document.querySelector('[data-reweave]').addEventListener('click', reset);

new ResizeObserver(layout).observe(hero);

let last = performance.now();
let carry = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  carry += dt;
  let solves = 0;
  while (carry >= STEP && solves < 4) {
    step(STEP);
    carry -= STEP;
    solves++;
  }
  if (solves === 4) carry = 0;
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
