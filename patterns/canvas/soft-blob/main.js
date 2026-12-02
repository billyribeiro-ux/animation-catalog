/**
 * A soft body made of one ring of points. Every point is spring-pulled toward its place on a
 * circle around the ring's centroid (shape memory), smoothed toward its near neighbours and
 * damped, so a shove travels around the body as a wobble that settles back to round.
 */

// --- Tunables ---------------------------------------------------------------------------------
const POINTS = 48; // points on the ring
const RADIUS = 0.3; // body radius as a share of the hero's shorter side
const SHAPE = 120; // s⁻² pull toward the remembered circle
const NEIGHBOUR = 560; // s⁻² smoothing against the two adjacent points
const BEND = 90; // s⁻² smoothing against the points two steps away
const DAMPING = 3.4; // s⁻¹ velocity loss
const GRAVITY = 1500; // px/s²; the blob rests on the floor under its own weight
const HOME = 24; // s⁻² pull that keeps the blob centred where it was put
const BREATH = 0.016; // idle scale swing that keeps the body alive at rest
const POKE = 640; // px/s impulse of a click
const POINTER_RADIUS = 38; // px the pointer dents into the body
const STEP = 1 / 120; // seconds per simulation step
const WARMUP = 2.5; // seconds simulated before the first frame
const TAU = Math.PI * 2;
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const x = new Float32Array(POINTS);
const y = new Float32Array(POINTS);
const vx = new Float32Array(POINTS);
const vy = new Float32Array(POINTS);

let width = 0;
let height = 0;
let unit = 1;
let radius = 100;
let homeX = 0;
let homeY = 0;
let floor = 0;
let simTime = 0;
let energy = 0;
let blinkAt = 3.2;
let blink = 0;
let squash = 0; // -1..1 lean of the click that poked the body
const pointer = { x: 0, y: 0, active: false };

function layout() {
  const nextWidth = Math.max(1, hero.clientWidth);
  const nextHeight = Math.max(1, hero.clientHeight);
  width = nextWidth;
  height = nextHeight;
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  unit = Math.min(width, height) / 720;
  radius = RADIUS * Math.min(width, height);
  floor = height * 0.93;
  homeX = width < 760 ? width * 0.5 : width * 0.7;
  homeY = floor - radius * 0.92;
  for (let index = 0; index < POINTS; index++) {
    const theta = (index / POINTS) * TAU;
    x[index] = homeX + Math.cos(theta) * radius;
    y[index] = homeY + Math.sin(theta) * radius;
    vx[index] = 0;
    vy[index] = 0;
  }
  simTime = 0;
}

function step(dt) {
  simTime += dt;
  let centerX = 0;
  let centerY = 0;
  for (let index = 0; index < POINTS; index++) {
    centerX += x[index];
    centerY += y[index];
  }
  centerX /= POINTS;
  centerY /= POINTS;

  const breath = Math.sin(simTime * 1.7) * BREATH;
  const goalX = radius * (1 + breath);
  const goalY = radius * (1 - breath);
  const keep = 1 - DAMPING * dt;
  const gravity = GRAVITY * unit;
  const homePullX = (homeX - centerX) * HOME;
  const homePullY = (homeY - centerY) * HOME;
  energy = 0;

  for (let index = 0; index < POINTS; index++) {
    const theta = (index / POINTS) * TAU;
    const prev = (index + POINTS - 1) % POINTS;
    const next = (index + 1) % POINTS;
    const prev2 = (index + POINTS - 2) % POINTS;
    const next2 = (index + 2) % POINTS;
    const ax =
      (centerX + Math.cos(theta) * goalX - x[index]) * SHAPE +
      (x[prev] + x[next] - 2 * x[index]) * NEIGHBOUR +
      (x[prev2] + x[next2] - 2 * x[index]) * BEND +
      homePullX;
    const ay =
      (centerY + Math.sin(theta) * goalY - y[index]) * SHAPE +
      (y[prev] + y[next] - 2 * y[index]) * NEIGHBOUR +
      (y[prev2] + y[next2] - 2 * y[index]) * BEND +
      homePullY +
      gravity;
    vx[index] = (vx[index] + ax * dt) * keep;
    vy[index] = (vy[index] + ay * dt) * keep;
    x[index] += vx[index] * dt;
    y[index] += vy[index] * dt;
    energy += vx[index] * vx[index] + vy[index] * vy[index];

    if (y[index] > floor) {
      y[index] = floor;
      if (vy[index] > 0) vy[index] *= -0.12;
      vx[index] *= 0.96;
    }
  }
  energy /= POINTS;

  if (pointer.active) {
    const reach = POINTER_RADIUS * unit;
    for (let index = 0; index < POINTS; index++) {
      const dx = x[index] - pointer.x;
      const dy = y[index] - pointer.y;
      const distance = Math.hypot(dx, dy);
      if (distance >= reach) continue;
      const depth = (reach - distance) * 0.6;
      x[index] += (dx / (distance || 1)) * depth;
      y[index] += (dy / (distance || 1)) * depth;
    }
  }

  if (simTime > blinkAt) {
    blink = 1;
    blinkAt = simTime + 2.6 + Math.random() * 2.6;
  }
  if (blink > 0) blink = Math.max(0, blink - dt * 7);
}

function poke(atX, atY) {
  squash = Math.atan2(atY - homeY, atX - homeX);
  for (let index = 0; index < POINTS; index++) {
    const theta = (index / POINTS) * TAU;
    const lean = 0.55 + 0.45 * Math.cos(2 * (theta - squash));
    vx[index] += Math.cos(theta) * POKE * unit * lean;
    vy[index] += Math.sin(theta) * POKE * unit * lean;
  }
}

function draw() {
  ctx.clearRect(0, 0, width, height);

  let centerX = 0;
  let centerY = 0;
  let left = width;
  let right = 0;
  for (let index = 0; index < POINTS; index++) {
    centerX += x[index];
    centerY += y[index];
    if (x[index] < left) left = x[index];
    if (x[index] > right) right = x[index];
  }
  centerX /= POINTS;
  centerY /= POINTS;

  // Shadow, then the body as one smooth closed curve through the ring.
  ctx.fillStyle = 'rgba(20, 19, 22, 0.2)';
  ctx.beginPath();
  ctx.ellipse(centerX, floor + 14 * unit, (right - left) * 0.5, 13 * unit, 0, 0, TAU);
  ctx.fill();

  ctx.fillStyle = '#ff5a1f';
  ctx.beginPath();
  ctx.moveTo((x[POINTS - 1] + x[0]) * 0.5, (y[POINTS - 1] + y[0]) * 0.5);
  for (let index = 0; index < POINTS; index++) {
    const next = (index + 1) % POINTS;
    ctx.quadraticCurveTo(x[index], y[index], (x[index] + x[next]) * 0.5, (y[index] + y[next]) * 0.5);
  }
  ctx.closePath();
  ctx.fill();

  // A soft highlight that rides with the top-left of the body.
  ctx.save();
  ctx.clip();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.beginPath();
  ctx.ellipse(centerX - radius * 0.3, centerY - radius * 0.45, radius * 0.42, radius * 0.26, -0.5, 0, TAU);
  ctx.fill();
  ctx.restore();

  // Eyes sit where the ring is, so they ride the wobble.
  const lid = blink > 0 ? Math.max(0.08, Math.abs(1 - blink * 2)) : 1;
  const squint = energy > 90000 ? 0.45 : 1;
  const lookX = pointer.active ? pointer.x - centerX : 0;
  const lookY = pointer.active ? pointer.y - centerY : 0;
  const look = Math.hypot(lookX, lookY) || 1;
  const eye = radius * 0.125;
  for (let side = 0; side < 2; side++) {
    const theta = side ? -0.62 : Math.PI + 0.62;
    const ring = Math.round(((theta + TAU) % TAU) / TAU * POINTS) % POINTS;
    const stretch = Math.hypot(x[ring] - centerX, y[ring] - centerY) / radius;
    const eyeX = centerX + Math.cos(theta) * radius * 0.4 * stretch;
    const eyeY = centerY + Math.sin(theta) * radius * 0.4 * stretch;
    ctx.fillStyle = '#fff8ea';
    ctx.beginPath();
    ctx.ellipse(eyeX, eyeY, eye, eye * lid * squint, 0, 0, TAU);
    ctx.fill();
    if (lid > 0.3) {
      ctx.fillStyle = '#141316';
      ctx.beginPath();
      ctx.arc(eyeX + (lookX / look) * eye * 0.38, eyeY + (lookY / look) * eye * 0.38, eye * 0.5, 0, TAU);
      ctx.fill();
    }
  }

  ctx.strokeStyle = '#141316';
  ctx.fillStyle = '#141316';
  ctx.lineWidth = 3 * unit;
  ctx.lineCap = 'round';
  const mouthX = centerX;
  const mouthY = centerY + radius * 0.3;
  if (energy > 60000) {
    ctx.beginPath();
    ctx.arc(mouthX, mouthY, radius * 0.06, 0, TAU);
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.arc(mouthX, mouthY - radius * 0.03, radius * 0.11, 0.2 * Math.PI, 0.8 * Math.PI);
    ctx.stroke();
  }
}

hero.addEventListener('pointermove', (event) => {
  const rect = canvas.getBoundingClientRect();
  pointer.x = event.clientX - rect.left;
  pointer.y = event.clientY - rect.top;
  pointer.active = true;
});
hero.addEventListener('pointerleave', () => {
  pointer.active = false;
});
hero.addEventListener('pointerdown', (event) => {
  const rect = canvas.getBoundingClientRect();
  poke(event.clientX - rect.left, event.clientY - rect.top);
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
  while (carry >= STEP && solves < 8) {
    step(STEP);
    carry -= STEP;
    solves++;
  }
  if (solves === 8) carry = 0;
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
