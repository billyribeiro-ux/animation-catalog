/**
 * Chain-follow snake.
 *
 * The head is a spring-damper body chasing the pointer (clamped acceleration, clamped speed);
 * every following node keeps a fixed distance to the one ahead, so the spine inherits the
 * head's motion with a natural lag. A travelling sine wave, applied at render time as a
 * lateral offset, makes the body slither. When the pointer rests, the head wanders on a
 * Lissajous path instead.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SEGMENTS = 46; // nodes along the spine
const SPACING = 13; // px between nodes
const FOLLOW_STIFF = 46; // head spring stiffness
const FOLLOW_DAMP = 7.5; // head spring damping
const MAX_SPEED = 1100; // px/s cap on the head
const MAX_ACCEL = 5200; // px/s² cap on the head
const WAVE_AMP = 10; // slither width, px
const WAVE_FREQ = 4.6; // slither beats per second
const WAVE_PHASE = 0.52; // rad of wave per node
const IDLE_AFTER = 2.6; // seconds without pointer movement before wandering
// ----------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const speedOut = document.querySelector('[data-speed]');
const stateOut = document.querySelector('[data-state]');
const segmentsOut = document.querySelector('[data-segments]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1;
let H = 1;
let nx = new Float32Array(SEGMENTS);
let ny = new Float32Array(SEGMENTS);
let rx = new Float32Array(SEGMENTS); // render positions (nodes + lateral wave)
let ry = new Float32Array(SEGMENTS);
let rad = new Float32Array(SEGMENTS);
let headVX = 0;
let headVY = 0;

const pointer = { x: -9999, y: -9999, lastMove: -9999 };
segmentsOut.textContent = String(SEGMENTS);

function layout() {
  W = Math.max(1, stage.clientWidth);
  H = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function radiusAt(i) {
  // Floor of 7 keeps neighbouring discs overlapping so the tail never beads apart.
  return 7 + 13 * Math.pow(1 - i / (SEGMENTS - 1), 1.5);
}

function initSnake() {
  for (let i = 0; i < SEGMENTS; i++) {
    nx[i] = W * 0.42 - i * SPACING;
    ny[i] = H * 0.62;
    rad[i] = radiusAt(i);
  }
  headVX = 0;
  headVY = 0;
}

function step(dt, t) {
  const idle = t - pointer.lastMove > IDLE_AFTER;
  let tx;
  let ty;
  if (idle || pointer.x < -9000) {
    tx = W * 0.5 + Math.sin(t * 0.47) * W * 0.3;
    ty = H * 0.55 + Math.sin(t * 0.83 + 1.7) * H * 0.26;
  } else {
    tx = pointer.x;
    ty = pointer.y;
  }
  if (stateOut.textContent !== (idle ? 'wandering' : 'following')) {
    stateOut.textContent = idle ? 'wandering' : 'following';
  }

  let ax = (tx - nx[0]) * FOLLOW_STIFF - headVX * FOLLOW_DAMP;
  let ay = (ty - ny[0]) * FOLLOW_STIFF - headVY * FOLLOW_DAMP;
  const amag = Math.hypot(ax, ay);
  if (amag > MAX_ACCEL) {
    ax = (ax / amag) * MAX_ACCEL;
    ay = (ay / amag) * MAX_ACCEL;
  }
  headVX += ax * dt;
  headVY += ay * dt;
  const speed = Math.hypot(headVX, headVY);
  if (speed > MAX_SPEED) {
    headVX = (headVX / speed) * MAX_SPEED;
    headVY = (headVY / speed) * MAX_SPEED;
  }
  nx[0] += headVX * dt;
  ny[0] += headVY * dt;

  for (let i = 1; i < SEGMENTS; i++) {
    const dx = nx[i] - nx[i - 1];
    const dy = ny[i] - ny[i - 1];
    const d = Math.hypot(dx, dy) || 1e-4;
    nx[i] = nx[i - 1] + (dx / d) * SPACING;
    ny[i] = ny[i - 1] + (dy / d) * SPACING;
  }

  // Render positions: spine nodes plus a travelling lateral wave.
  for (let i = 0; i < SEGMENTS; i++) {
    const prev = Math.max(0, i - 1);
    const next = Math.min(SEGMENTS - 1, i + 1);
    let tx2 = nx[prev] - nx[next];
    let ty2 = ny[prev] - ny[next];
    const tl = Math.hypot(tx2, ty2) || 1;
    tx2 /= tl;
    ty2 /= tl;
    const env = Math.pow(Math.sin((Math.PI * i) / (SEGMENTS - 1)), 0.65);
    const off = Math.sin(t * WAVE_FREQ - i * WAVE_PHASE) * WAVE_AMP * env;
    rx[i] = nx[i] - ty2 * off;
    ry[i] = ny[i] + tx2 * off;
  }
}

function mix(c1, c2, k) {
  return `rgb(${Math.round(c1[0] + (c2[0] - c1[0]) * k)},${Math.round(c1[1] + (c2[1] - c1[1]) * k)},${Math.round(c1[2] + (c2[2] - c1[2]) * k)})`;
}
const BODY_DARK = [18, 53, 41];
const BODY_MID = [46, 122, 88];

function draw(t) {
  ctx.clearRect(0, 0, W, H);

  // Soft ground shadow.
  ctx.fillStyle = 'rgba(30, 48, 38, 0.1)';
  for (let i = SEGMENTS - 1; i >= 0; i--) {
    ctx.beginPath();
    ctx.arc(rx[i], ry[i] + rad[i] * 0.55 + 6, rad[i] * 0.92, 0, Math.PI * 2);
    ctx.fill();
  }

  // Body, tail first so the head paints on top.
  for (let i = SEGMENTS - 1; i >= 0; i--) {
    const k = Math.sin((Math.PI * i) / (SEGMENTS - 1));
    ctx.fillStyle = mix(BODY_DARK, BODY_MID, 0.15 + k * 0.75);
    ctx.beginPath();
    ctx.arc(rx[i], ry[i], rad[i], 0, Math.PI * 2);
    ctx.fill();
  }

  // Dorsal stripe and spine dots.
  for (let i = 4; i < SEGMENTS - 3; i++) {
    const prev = i - 1;
    const next = i + 1;
    let tx2 = rx[prev] - rx[next];
    let ty2 = ry[prev] - ry[next];
    const tl = Math.hypot(tx2, ty2) || 1;
    tx2 /= tl;
    ty2 /= tl;
    let px = -ty2;
    let py = tx2;
    if (py > 0) {
      px = -px;
      py = -py;
    }
    ctx.fillStyle = 'rgba(168, 217, 176, 0.85)';
    ctx.beginPath();
    ctx.arc(rx[i] + px * rad[i] * 0.34, ry[i] + py * rad[i] * 0.34, rad[i] * 0.4, 0, Math.PI * 2);
    ctx.fill();
    if (i % 4 === 0 && rad[i] > 10) {
      ctx.fillStyle = 'rgba(10, 34, 26, 0.32)';
      ctx.beginPath();
      ctx.arc(rx[i], ry[i], rad[i] * 0.26, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Head: snout, eyes that look at the pointer, an occasional tongue flick.
  const hdX = rx[0] - rx[1];
  const hdY = ry[0] - ry[1];
  const hl = Math.hypot(hdX, hdY) || 1;
  const hx = hdX / hl;
  const hy = hdY / hl;
  const angle = Math.atan2(hy, hx);
  ctx.fillStyle = 'rgb(20,60,45)';
  ctx.beginPath();
  ctx.ellipse(rx[0] + hx * 6, ry[0] + hy * 6, rad[0] * 1.16, rad[0] * 0.9, angle, 0, Math.PI * 2);
  ctx.fill();

  const perX = -hy;
  const perY = hx;
  for (const side of [-1, 1]) {
    const ex = rx[0] + hx * rad[0] * 0.3 + perX * side * rad[0] * 0.62;
    const ey = ry[0] + hy * rad[0] * 0.3 + perY * side * rad[0] * 0.62;
    ctx.fillStyle = '#f3efdf';
    ctx.beginPath();
    ctx.arc(ex, ey, rad[0] * 0.34, 0, Math.PI * 2);
    ctx.fill();
    let pdx = pointer.x - ex;
    let pdy = pointer.y - ey;
    const pl = Math.hypot(pdx, pdy) || 1;
    const look = Math.min(rad[0] * 0.16, pl * 0.02 + 1.2);
    ctx.fillStyle = '#14231c';
    ctx.beginPath();
    ctx.arc(ex + (pdx / pl) * look, ey + (pdy / pl) * look, rad[0] * 0.17, 0, Math.PI * 2);
    ctx.fill();
  }

  const flick = t % 3.4;
  if (flick < 0.38) {
    const len = Math.sin((flick / 0.38) * Math.PI) * 16;
    const tipX = rx[0] + hx * (rad[0] * 1.16 + 6 + len);
    const tipY = ry[0] + hy * (rad[0] * 1.16 + 6 + len);
    ctx.strokeStyle = '#d4485a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(rx[0] + hx * rad[0] * 0.9, ry[0] + hy * rad[0] * 0.9);
    ctx.lineTo(tipX, tipY);
    ctx.moveTo(tipX, tipY);
    ctx.lineTo(tipX + (hx - perX * 0.7) * 5, tipY + (hy - perY * 0.7) * 5);
    ctx.moveTo(tipX, tipY);
    ctx.lineTo(tipX + (hx + perX * 0.7) * 5, tipY + (hy + perY * 0.7) * 5);
    ctx.stroke();
  }
}

let last = performance.now();
let readoutTick = 0;

function frame(now) {
  const t = now / 1000;
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  step(dt, t);
  draw(t);
  readoutTick++;
  if (readoutTick % 12 === 0) {
    speedOut.textContent = String(Math.round(Math.hypot(headVX, headVY)));
  }
  requestAnimationFrame(frame);
}

window.addEventListener('pointermove', (event) => {
  pointer.x = event.clientX;
  pointer.y = event.clientY;
  pointer.lastMove = event.timeStamp / 1000;
});

window.addEventListener('resize', () => {
  layout();
});

layout();
initSnake();
requestAnimationFrame(frame);
