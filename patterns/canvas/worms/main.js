/**
 * Wandering chain creatures. Each worm has a heading that drifts with a sum of sines and is
 * steered back from the edges. Its body is a chain of points where every link is pulled to
 * exactly one link-length from the one in front, so the body traces the head's path. That is
 * the whole model: no spline is fitted, the smooth curve is the path itself.
 */

// --- Tunables ---------------------------------------------------------------------------------
const WORMS = 60; // creatures on screen
const SEGMENTS = 26; // links per body, head included
const LINK = 7; // px between links in a 720px-tall hero
const SPEED = [80, 190]; // px/s, slowest to fastest worm
const TURN = 2.6; // rad/s strength of the heading drift
const EDGE = 80; // px from an edge at which worms turn back
const FLEE = 150; // px radius around the pointer worms steer out of
const STEP = 1 / 60; // seconds per simulation step
const WARMUP = 3.5; // seconds simulated before the first frame
const PALETTE = ['#c6ff4a', '#45e3ff', '#ff5ad1', '#ffd84a', '#ff8a3d', '#9d8bff'];
const WIDTHS = [7, 5.6, 4.3, 3.1, 2]; // body width per band of five links, head first
const BAND = 5;
const TAU = Math.PI * 2;
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const COUNT = WORMS * SEGMENTS;
const bodyX = new Float32Array(COUNT);
const bodyY = new Float32Array(COUNT);
const headX = new Float32Array(WORMS);
const headY = new Float32Array(WORMS);
const heading = new Float32Array(WORMS);
const speed = new Float32Array(WORMS);
const phaseA = new Float32Array(WORMS);
const phaseB = new Float32Array(WORMS);
const rateA = new Float32Array(WORMS);
const rateB = new Float32Array(WORMS);
const colors = new Array(WORMS);

let width = 0;
let height = 0;
let unit = 1;
let link = LINK;
let simTime = 0;

let seed = 5;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
for (let worm = 0; worm < WORMS; worm++) {
  phaseA[worm] = random() * TAU;
  phaseB[worm] = random() * TAU;
  rateA[worm] = 0.3 + random() * 0.6;
  rateB[worm] = 1.1 + random() * 1.3;
  colors[worm] = PALETTE[worm % PALETTE.length];
}

const pointer = { x: 0, y: 0, active: false };
const wrap = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle));

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  unit = Math.min(width, height) / 720;
  link = LINK * unit;
  simTime = 0;
  for (let worm = 0; worm < WORMS; worm++) {
    headX[worm] = random() * width;
    headY[worm] = random() * height;
    heading[worm] = random() * TAU;
    speed[worm] = (SPEED[0] + random() * (SPEED[1] - SPEED[0])) * unit;
    const cos = Math.cos(heading[worm]);
    const sin = Math.sin(heading[worm]);
    for (let segment = 0; segment < SEGMENTS; segment++) {
      const index = worm * SEGMENTS + segment;
      bodyX[index] = headX[worm] - cos * segment * link;
      bodyY[index] = headY[worm] - sin * segment * link;
    }
  }
}

function step(dt) {
  simTime += dt;
  const edge = EDGE * unit;
  const flee = FLEE * unit;
  for (let worm = 0; worm < WORMS; worm++) {
    const drift =
      Math.sin(simTime * rateA[worm] + phaseA[worm]) * 0.65 + Math.sin(simTime * rateB[worm] + phaseB[worm]) * 0.35;
    let direction = heading[worm] + drift * TURN * dt;

    // Steer back inside the frame, and away from the pointer.
    let steerX = 0;
    let steerY = 0;
    if (headX[worm] < edge) steerX += (edge - headX[worm]) / edge;
    else if (headX[worm] > width - edge) steerX -= (headX[worm] - (width - edge)) / edge;
    if (headY[worm] < edge) steerY += (edge - headY[worm]) / edge;
    else if (headY[worm] > height - edge) steerY -= (headY[worm] - (height - edge)) / edge;
    if (pointer.active) {
      const awayX = headX[worm] - pointer.x;
      const awayY = headY[worm] - pointer.y;
      const distance = Math.hypot(awayX, awayY);
      if (distance < flee) {
        steerX += (awayX / (distance || 1)) * (1 - distance / flee) * 4;
        steerY += (awayY / (distance || 1)) * (1 - distance / flee) * 4;
      }
    }
    if (steerX || steerY) direction += wrap(Math.atan2(steerY, steerX) - direction) * 5 * dt;
    heading[worm] = direction;

    const cos = Math.cos(direction);
    const sin = Math.sin(direction);
    headX[worm] += cos * speed[worm] * dt;
    headY[worm] += sin * speed[worm] * dt;

    const base = worm * SEGMENTS;
    bodyX[base] = headX[worm];
    bodyY[base] = headY[worm];
    let leadX = headX[worm];
    let leadY = headY[worm];
    for (let segment = 1; segment < SEGMENTS; segment++) {
      const index = base + segment;
      const dx = leadX - bodyX[index];
      const dy = leadY - bodyY[index];
      const distance = Math.sqrt(dx * dx + dy * dy) || 0.0001;
      if (distance > link) {
        const pull = (distance - link) / distance;
        bodyX[index] += dx * pull;
        bodyY[index] += dy * pull;
      }
      leadX = bodyX[index];
      leadY = bodyY[index];
    }
  }
}

function draw() {
  ctx.clearRect(0, 0, width, height);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Five strokes per body, each a band of links at one width: a taper without per-link calls.
  for (let band = 0; band < WIDTHS.length; band++) {
    ctx.lineWidth = WIDTHS[band] * unit;
    const from = band * BAND;
    const to = Math.min(SEGMENTS - 1, from + BAND);
    for (let worm = 0; worm < WORMS; worm++) {
      const base = worm * SEGMENTS;
      ctx.strokeStyle = colors[worm];
      ctx.beginPath();
      ctx.moveTo(bodyX[base + from], bodyY[base + from]);
      for (let segment = from + 1; segment <= to; segment++) ctx.lineTo(bodyX[base + segment], bodyY[base + segment]);
      ctx.stroke();
    }
  }

  // Eyes on every head, looking the way the worm is going.
  for (let worm = 0; worm < WORMS; worm++) {
    const cos = Math.cos(heading[worm]);
    const sin = Math.sin(heading[worm]);
    for (let side = -1; side <= 1; side += 2) {
      const eyeX = headX[worm] + cos * 1.5 * unit - sin * side * 3.5 * unit;
      const eyeY = headY[worm] + sin * 1.5 * unit + cos * side * 3.5 * unit;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(eyeX, eyeY, 2.7 * unit, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#0a0b0e';
      ctx.beginPath();
      ctx.arc(eyeX + cos * 0.9 * unit, eyeY + sin * 0.9 * unit, 1.3 * unit, 0, TAU);
      ctx.fill();
    }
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
