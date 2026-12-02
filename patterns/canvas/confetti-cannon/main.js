/**
 * Multi-burst confetti cannon on a 2D canvas.
 *
 * Fires sequenced bursts from alternating corner cannons (plus on-demand button clicks) into a
 * fixed-size particle pool. Physics integrates in fixed wall-clock substeps with air drag,
 * lateral flutter and 3D paper tilt so every piece tumbles realistically even at low frame rates.
 */

// --- Tunables ---------------------------------------------------------------------------------
const MAX_PARTICLES = 900; // preallocated particle pool size
const BURST_COUNT = 165; // confetti pieces launched per cannon shot
const GRAVITY = 520; // downward acceleration in px/s^2
const AIR_DRAG = 0.988; // per-60Hz-step velocity damping
const CYCLE_SECONDS = 3.6; // loop duration for the automated multi-burst sequence
const WARMUP = 0.34; // seconds pre-simulated on load so burst 1 is already airborne
const PALETTE = [
  ['#ff3b5c', '#c92342'],
  ['#ff9f1c', '#d1780a'],
  ['#2ec4b6', '#1e8f85'],
  ['#3a86ff', '#225dc4'],
  ['#8338ec', '#5d1fb8'],
  ['#ffbe0b', '#cc9200'],
];
// Automated volley schedule within each cycle: [timeSec, originX, originY, angleDeg, spreadDeg, power]
const VOLLEY_PLAN = [
  [0.0, 0.04, 0.92, -52, 34, 1.08],
  [0.52, 0.96, 0.92, -128, 34, 1.12],
  [1.06, 0.08, 0.94, -58, 34, 1.18],
  [1.12, 0.92, 0.94, -122, 34, 1.18],
];
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const fireBtn = document.querySelector('[data-fire]');
const volleyEl = document.querySelector('[data-volley]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const STEP = 1 / 60;

// Deterministic PRNG for repeatable, well-composed bursts.
let seed = 1337;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

// Preallocated particle pool (zero allocations during simulation).
const pool = Array.from({ length: MAX_PARTICLES }, () => ({
  alive: false,
  x: 0, y: 0, vx: 0, vy: 0,
  w: 10, h: 6, shape: 0,
  rot: 0, vrot: 0, tilt: 0, vtilt: 0,
  wobble: 0, wobbleSpeed: 0,
  front: '#ff3b5c', back: '#c92342',
  age: 0, life: 3,
}));
let cursor = 0;

let width = 1280;
let height = 720;
let simTime = 0;
let firedCycle = -1;
const firedStep = new Uint8Array(VOLLEY_PLAN.length);
let volleyCount = 0;
const startAt = performance.now();

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function fireCannon(ox, oy, angleDeg, spreadDeg, power) {
  volleyCount++;
  volleyEl.textContent = String(volleyCount).padStart(2, '0');
  const scale = Math.min(width, height) / 720;
  const baseSpeed = 1240 * scale * power;
  const startX = width * ox;
  const startY = height * oy;

  for (let i = 0; i < BURST_COUNT; i++) {
    const p = pool[cursor];
    cursor = (cursor + 1) % MAX_PARTICLES;

    const angle = ((angleDeg + (rand() - 0.5) * spreadDeg) * Math.PI) / 180;
    const speed = baseSpeed * (0.58 + rand() * 0.56);
    const swatch = PALETTE[Math.floor(rand() * PALETTE.length)];
    const shapeRoll = rand();

    p.alive = true;
    p.x = startX + (rand() - 0.5) * 18;
    p.y = startY + (rand() - 0.5) * 14;
    p.vx = Math.cos(angle) * speed;
    p.vy = Math.sin(angle) * speed;
    p.shape = shapeRoll < 0.62 ? 0 : shapeRoll < 0.84 ? 1 : 2; // slip, ribbon, foil disc
    p.w = p.shape === 1 ? 16 + rand() * 9 : 9 + rand() * 8;
    p.h = p.shape === 1 ? 4 + rand() * 2.5 : 6 + rand() * 5;
    p.rot = rand() * Math.PI * 2;
    p.vrot = (rand() - 0.5) * 9;
    p.tilt = rand() * Math.PI * 2;
    p.vtilt = 5 + rand() * 9;
    p.wobble = rand() * Math.PI * 2;
    p.wobbleSpeed = 3.5 + rand() * 4;
    p.front = swatch[0];
    p.back = swatch[1];
    p.age = 0;
    p.life = 2.6 + rand() * 1.4;
  }
}

function stepPhysics() {
  const cycle = Math.floor(simTime / CYCLE_SECONDS);
  const local = simTime - cycle * CYCLE_SECONDS;
  if (cycle !== firedCycle) {
    firedCycle = cycle;
    firedStep.fill(0);
  }
  for (let i = 0; i < VOLLEY_PLAN.length; i++) {
    if (!firedStep[i] && local >= VOLLEY_PLAN[i][0]) {
      firedStep[i] = 1;
      const [, ox, oy, angle, spread, power] = VOLLEY_PLAN[i];
      fireCannon(ox, oy, angle, spread, power);
    }
  }

  for (let i = 0; i < MAX_PARTICLES; i++) {
    const p = pool[i];
    if (!p.alive) continue;
    p.age += STEP;
    if (p.age >= p.life || p.y > height + 40) {
      p.alive = false;
      continue;
    }
    p.vx *= AIR_DRAG;
    p.vy = p.vy * AIR_DRAG + GRAVITY * STEP;
    p.wobble += p.wobbleSpeed * STEP;
    p.x += (p.vx + Math.sin(p.wobble) * 48) * STEP;
    p.y += p.vy * STEP;
    p.rot += p.vrot * STEP;
    p.tilt += p.vtilt * STEP;
  }
  simTime += STEP;
}

function advanceTo(targetTime) {
  let steps = 0;
  while (simTime < targetTime && steps < 90) {
    stepPhysics();
    steps++;
  }
}

function draw() {
  ctx.clearRect(0, 0, width, height);

  for (let i = 0; i < MAX_PARTICLES; i++) {
    const p = pool[i];
    if (!p.alive) continue;

    const fade = Math.max(0, Math.min(1, (p.life - p.age) / 0.45));
    const flip = Math.cos(p.tilt);
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.scale(1, Math.max(0.18, Math.abs(flip)));
    ctx.fillStyle = flip >= 0 ? p.front : p.back;

    if (p.shape === 2) {
      ctx.beginPath();
      ctx.arc(0, 0, p.w * 0.42, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillRect(-p.w * 0.5, -p.h * 0.5, p.w, p.h);
    }
    ctx.restore();
  }
}

fireBtn.addEventListener('click', () => {
  fireCannon(0.06, 0.94, -58, 38, 1.12);
  fireCannon(0.94, 0.94, -122, 38, 1.12);
});

new ResizeObserver(layout).observe(hero);
layout();
advanceTo(WARMUP);
draw();

function frame(now) {
  advanceTo(WARMUP + (now - startAt) / 1000);
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
