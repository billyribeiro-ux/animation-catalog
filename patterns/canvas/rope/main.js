/**
 * A curtain of cords. Each cord is a chain of Verlet points joined by distance constraints,
 * pinned at the top and pulled by gravity and a breeze. The pointer is a soft circular field:
 * points inside it are eased out to its rim and carried along by its velocity, so a swipe
 * flings the cords and a resting pointer holds them apart.
 */

// --- Tunables ---------------------------------------------------------------------------------
const ROPES = 44; // cords across the curtain
const SEGMENTS = 30; // points per cord, anchor included
const FROM = 0.36; // share of the width where the curtain starts
const GRAVITY = 1900; // px/s²
const WIND = 560; // px/s² strength of the ambient sway
const GUST = 1700; // px/s² extra push of the gust that rolls through every few seconds
const DAMPING = 0.988; // velocity kept per step
const ITERATIONS = 3; // constraint passes per step
const POINTER_RADIUS = 96; // px radius of the field around the pointer
const STEP = 1 / 90; // seconds per simulation step
const WARMUP = 2.2; // seconds simulated before the first frame
const PALETTE = ['#ff6b3d', '#f4e6cf', '#ffb23f', '#e8557d', '#6fb3ff'];
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const COUNT = ROPES * SEGMENTS;
const x = new Float32Array(COUNT);
const y = new Float32Array(COUNT);
const oldX = new Float32Array(COUNT);
const oldY = new Float32Array(COUNT);
const rest = new Float32Array(ROPES);
const colors = new Array(ROPES);

let width = 0;
let height = 0;
let unit = 1;
let fromX = 0;
let simTime = 0;

let seed = 91;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
// Scalloped lengths and a shuffled palette, fixed once so the curtain is composed, not noisy.
const shape = new Float32Array(ROPES);
const swayPhase = new Float32Array(ROPES);
for (let k = 0; k < ROPES; k++) {
  shape[k] = 0.6 + 0.24 * Math.sin(k * 0.42) + 0.07 * Math.sin(k * 1.37);
  swayPhase[k] = random() * Math.PI * 2;
  colors[k] = PALETTE[k % PALETTE.length];
}

const pointer = { x: 0, y: 0, vx: 0, vy: 0, time: 0, active: false };

// The pointer's field is drawn as a pre-rendered soft disc so no gradient is built per frame.
const sprite = document.createElement('canvas');
sprite.width = sprite.height = 128;
const spriteCtx = sprite.getContext('2d');
const glow = spriteCtx.createRadialGradient(64, 64, 0, 64, 64, 64);
glow.addColorStop(0, 'rgba(255, 238, 208, 0.92)');
glow.addColorStop(0.3, 'rgba(255, 214, 166, 0.34)');
glow.addColorStop(1, 'rgba(255, 214, 166, 0)');
spriteCtx.fillStyle = glow;
spriteCtx.fillRect(0, 0, 128, 128);

function layout() {
  const nextWidth = Math.max(1, hero.clientWidth);
  const nextHeight = Math.max(1, hero.clientHeight);
  width = nextWidth;
  height = nextHeight;
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  unit = Math.min(width, height) / 720;
  fromX = width < 760 ? 0 : width * FROM;
  for (let k = 0; k < ROPES; k++) {
    const anchorX = fromX + ((k + 0.5) / ROPES) * (width - fromX);
    const length = Math.max(0.3, shape[k]) * height;
    rest[k] = length / (SEGMENTS - 1);
    for (let i = 0; i < SEGMENTS; i++) {
      const index = k * SEGMENTS + i;
      x[index] = anchorX + Math.sin(i * 0.35 + swayPhase[k]) * i * 0.4;
      y[index] = i * rest[k];
      oldX[index] = x[index];
      oldY[index] = y[index];
    }
  }
  simTime = 0;
}

function push() {
  if (!pointer.active) return;
  const radius = POINTER_RADIUS * unit;
  const radiusSquared = radius * radius;
  for (let index = 0; index < COUNT; index++) {
    if (index % SEGMENTS === 0) continue;
    const dx = x[index] - pointer.x;
    const dy = y[index] - pointer.y;
    const distanceSquared = dx * dx + dy * dy;
    if (distanceSquared >= radiusSquared) continue;
    const distance = Math.sqrt(distanceSquared) || 0.001;
    const depth = (radius - distance) * 0.3;
    x[index] += (dx / distance) * depth + pointer.vx * STEP * 0.35;
    y[index] += (dy / distance) * depth + pointer.vy * STEP * 0.35;
  }
}

function step(dt) {
  simTime += dt;
  const dtSquared = dt * dt;
  const gust = Math.pow(Math.max(0, Math.sin(simTime * 0.31 + 1.2)), 8) * GUST;
  for (let k = 0; k < ROPES; k++) {
    const base = k * SEGMENTS;
    for (let i = 1; i < SEGMENTS; i++) {
      const index = base + i;
      const currentX = x[index];
      const currentY = y[index];
      const sway =
        Math.sin(simTime * 0.85 + currentY * 0.006 + swayPhase[k]) * 0.65 +
        Math.sin(simTime * 0.39 + k * 0.9) * 0.35;
      const ax = (sway * WIND + gust) * unit;
      x[index] = currentX + (currentX - oldX[index]) * DAMPING + ax * dtSquared;
      y[index] = currentY + (currentY - oldY[index]) * DAMPING + GRAVITY * unit * dtSquared;
      oldX[index] = currentX;
      oldY[index] = currentY;
    }
  }
  push();
  for (let pass = 0; pass < ITERATIONS; pass++) {
    for (let k = 0; k < ROPES; k++) {
      const length = rest[k];
      for (let i = 1; i < SEGMENTS; i++) {
        const b = k * SEGMENTS + i;
        const a = b - 1;
        const dx = x[b] - x[a];
        const dy = y[b] - y[a];
        const distance = Math.sqrt(dx * dx + dy * dy) || 0.0001;
        const slack = (distance - length) / distance;
        if (i === 1) {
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
  push();
  pointer.vx *= 0.86;
  pointer.vy *= 0.86;
}

function draw() {
  ctx.clearRect(0, 0, width, height);

  if (pointer.active) {
    const radius = POINTER_RADIUS * unit * 1.3;
    ctx.drawImage(sprite, pointer.x - radius, pointer.y - radius, radius * 2, radius * 2);
  }

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 4 * unit;
  for (let k = 0; k < ROPES; k++) {
    const base = k * SEGMENTS;
    ctx.strokeStyle = colors[k];
    ctx.beginPath();
    ctx.moveTo(x[base], y[base]);
    for (let i = 1; i < SEGMENTS - 1; i++) {
      const index = base + i;
      ctx.quadraticCurveTo(x[index], y[index], (x[index] + x[index + 1]) * 0.5, (y[index] + y[index + 1]) * 0.5);
    }
    ctx.lineTo(x[base + SEGMENTS - 1], y[base + SEGMENTS - 1]);
    ctx.stroke();
  }

  // Knots every eighth point give the eye something to follow as the cords swing.
  ctx.lineWidth = 2 * unit;
  ctx.fillStyle = '#0c1a22';
  for (let k = 0; k < ROPES; k++) {
    ctx.strokeStyle = colors[k];
    for (let i = 7; i < SEGMENTS; i += 8) {
      const index = k * SEGMENTS + i;
      ctx.beginPath();
      ctx.arc(x[index], y[index], 5.2 * unit, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  ctx.fillStyle = '#27404c';
  ctx.fillRect(fromX, 0, width - fromX, 3 * unit);
}

hero.addEventListener('pointermove', (event) => {
  const rect = canvas.getBoundingClientRect();
  const nextX = event.clientX - rect.left;
  const nextY = event.clientY - rect.top;
  if (pointer.active) {
    const elapsed = Math.max(1 / 240, (event.timeStamp - pointer.time) / 1000);
    pointer.vx = pointer.vx * 0.5 + ((nextX - pointer.x) / elapsed) * 0.5;
    pointer.vy = pointer.vy * 0.5 + ((nextY - pointer.y) / elapsed) * 0.5;
  }
  pointer.time = event.timeStamp;
  pointer.x = nextX;
  pointer.y = nextY;
  pointer.active = true;
});
hero.addEventListener('pointerleave', () => {
  pointer.active = false;
  pointer.vx = 0;
  pointer.vy = 0;
});

layout();
for (let time = 0; time < WARMUP; time += STEP) step(STEP);

new ResizeObserver(layout).observe(hero);

let last = performance.now();
let carry = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  carry += dt;
  let solves = 0;
  while (carry >= STEP && solves < 5) {
    step(STEP);
    carry -= STEP;
    solves++;
  }
  if (solves === 5) carry = 0;
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
