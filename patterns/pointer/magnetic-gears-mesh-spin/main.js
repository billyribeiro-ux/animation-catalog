/**
 * Gear train driven by a pointer sweep. Five spur gears share a module, so their pitch
 * circles touch and the train meshes. A single train speed carries the whole shaft: gear i
 * runs at trainSpeed x (T0/Ti) x (-1)^i, so direction alternates and speed divides by each
 * tooth ratio. The pointer's horizontal sweep, faded by distance, torques the train; the
 * train coasts on inertia, and after a pause it settles into a slow clockwork idle.
 */

// --- Tunables ---------------------------------------------------------------------------------
const TEETH = [12, 18, 14, 22, 16];
const MODULE = 7; // px of pitch circumference per tooth
const PROX_RADIUS = 250; // px reach of the sweep around a gear
const DRIVE_GAIN = 0.0042; // train speed gained per (px/s of sweep)
const FRICTION = 0.6; // share of train speed lost per second
const MAX_TRAIN = 9; // rad/s cap on the driver
const IDLE_DRIVE = 0.45; // rad/s the train idles at
const IDLE_AFTER = 1.8; // seconds without a sweep before idling
const TRAIN_YF = 0.52; // train centre height, fraction of the viewport
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const omegaEl = document.querySelector('[data-omega]');
const dirEl = document.querySelector('[data-dir]');
const engEl = document.querySelector('[data-eng]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const TAU = Math.PI * 2;
let gears = [];
let trainSpeed = 0;
let lastDrive = -10;
let lastOmega = '';
let lastDir = '';
let lastEng = '';

let px = -9999;
let py = -9999;
let pvx = 0;
let lastPX = 0;
let lastPT = -1;

function layout() {
  const W = Math.max(1, stage.clientWidth);
  const H = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const radii = TEETH.map((t) => (t * MODULE) / 2);
  let span = radii[0] + radii[radii.length - 1];
  for (let i = 0; i < radii.length - 1; i++) span += radii[i] + radii[i + 1];
  gears = [];
  for (let i = 0; i < TEETH.length; i++) {
    const r = radii[i];
    const x = i === 0 ? W / 2 - span / 2 + r : gears[i - 1].x + gears[i - 1].r + r;
    const brass = i % 2 === 0;
    const grad = ctx.createLinearGradient(0, -r - 10, 0, r + 10);
    if (brass) {
      grad.addColorStop(0, '#c09148');
      grad.addColorStop(1, '#77571f');
    } else {
      grad.addColorStop(0, '#9aa4ae');
      grad.addColorStop(1, '#4e5760');
    }
    gears.push({
      T: TEETH[i],
      r,
      x,
      y: H * TRAIN_YF,
      ang: Math.random() * TAU,
      w: 0,
      brass,
      grad,
      mark: Math.random() * TAU,
    });
  }
}

stage.addEventListener('pointermove', (e) => {
  const r = stage.getBoundingClientRect();
  const x = e.clientX - r.left;
  px = x;
  py = e.clientY - r.top;
  const now = e.timeStamp;
  if (lastPT > 0) {
    const dt = Math.max(6, now - lastPT);
    pvx += (((x - lastPX) / dt) * 1000 - pvx) * 0.45;
  }
  lastPX = x;
  lastPT = now;
});
stage.addEventListener('pointerleave', () => {
  px = -9999;
  py = -9999;
});

window.addEventListener('resize', layout);
layout();

function drawGear(g) {
  const T = g.T;
  const outer = g.r + MODULE * 0.95;
  const root = g.r - MODULE * 0.95;
  const step = TAU / T;
  const baseHalf = step * 0.3;
  const tipHalf = step * 0.17;
  ctx.save();
  ctx.translate(g.x, g.y);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
  ctx.beginPath();
  ctx.arc(7, 12, outer, 0, TAU);
  ctx.fill();
  ctx.rotate(g.ang);
  ctx.fillStyle = g.grad;
  ctx.strokeStyle = g.brass ? 'rgba(58, 42, 12, 0.9)' : 'rgba(28, 34, 42, 0.9)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let k = 0; k < T; k++) {
    const a = k * step;
    const r0 = a - baseHalf;
    const r1 = a - tipHalf;
    const r2 = a + tipHalf;
    const r3 = a + baseHalf;
    if (k === 0) ctx.moveTo(Math.cos(r0) * root, Math.sin(r0) * root);
    else ctx.lineTo(Math.cos(r0) * root, Math.sin(r0) * root);
    ctx.lineTo(Math.cos(r1) * outer, Math.sin(r1) * outer);
    ctx.arc(0, 0, outer, r1, r2);
    ctx.lineTo(Math.cos(r3) * root, Math.sin(r3) * root);
    ctx.arc(0, 0, root, r3, r0 + step);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = g.brass ? 'rgba(46, 32, 8, 0.55)' : 'rgba(20, 26, 34, 0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, root * 0.72, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(13, 18, 24, 0.85)';
  ctx.lineWidth = root * 0.15;
  ctx.beginPath();
  for (let k = 0; k < 5; k++) {
    const a = (k * TAU) / 5;
    ctx.moveTo(Math.cos(a) * root * 0.24, Math.sin(a) * root * 0.24);
    ctx.lineTo(Math.cos(a) * root * 0.7, Math.sin(a) * root * 0.7);
  }
  ctx.stroke();
  ctx.fillStyle = g.brass ? '#8a6a2e' : '#6a727c';
  ctx.beginPath();
  ctx.arc(0, 0, root * 0.2, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#12161b';
  ctx.beginPath();
  ctx.arc(0, 0, root * 0.09, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#ff8a4a';
  ctx.beginPath();
  ctx.arc(Math.cos(g.mark) * root * 0.46, Math.sin(g.mark) * root * 0.46, 3, 0, TAU);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = 'rgba(214, 222, 230, 0.5)';
  ctx.font = '500 10px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`${g.T}T · Ø${Math.round(g.r * 2)}`, g.x, g.y + g.r + MODULE + 22);
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const t = now / 1000;
  const W = Math.max(1, stage.clientWidth);
  const H = Math.max(1, stage.clientHeight);
  const windFade = Math.exp(-6 * dt);
  pvx *= windFade;

  let maxProx = 0;
  if (px > -999) {
    for (const g of gears) {
      const d = Math.hypot(px - g.x, py - g.y);
      const prox = Math.exp(-((d / PROX_RADIUS) ** 2));
      if (prox > maxProx) maxProx = prox;
    }
  }
  if (maxProx > 0.02 && Math.abs(pvx) > 30) {
    trainSpeed += pvx * maxProx * DRIVE_GAIN * dt;
    lastDrive = t;
  }
  trainSpeed = Math.max(-MAX_TRAIN, Math.min(MAX_TRAIN, trainSpeed));
  trainSpeed *= Math.exp(-FRICTION * dt);
  if (t - lastDrive > IDLE_AFTER) {
    const dir = trainSpeed >= 0 ? 1 : -1;
    trainSpeed += (IDLE_DRIVE * dir - trainSpeed) * Math.min(1, dt * 0.5);
  }
  for (let i = 0; i < gears.length; i++) {
    gears[i].w = trainSpeed * (TEETH[0] / TEETH[i]) * (i % 2 === 0 ? 1 : -1);
    gears[i].ang += gears[i].w * dt;
  }

  ctx.clearRect(0, 0, W, H);
  // pitch contact marks and mesh ratios between the gears
  ctx.font = '500 10px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'center';
  for (let i = 0; i < gears.length - 1; i++) {
    const a = gears[i];
    const b = gears[i + 1];
    const cxx = (a.x + b.x) / 2;
    ctx.strokeStyle = 'rgba(255, 138, 74, 0.45)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cxx - 5, a.y);
    ctx.lineTo(cxx + 5, a.y);
    ctx.moveTo(cxx, a.y - 5);
    ctx.lineTo(cxx, a.y + 5);
    ctx.stroke();
    ctx.fillStyle = 'rgba(214, 222, 230, 0.42)';
    ctx.fillText(`${a.T}:${b.T}`, cxx, a.y - 14);
  }
  for (const g of gears) drawGear(g);

  const omegaText = `${Math.abs(trainSpeed).toFixed(2)} rad/s`;
  if (omegaText !== lastOmega) {
    omegaEl.textContent = omegaText;
    lastOmega = omegaText;
  }
  const dir = trainSpeed >= 0 ? 'CW' : 'CCW';
  if (dir !== lastDir) {
    dirEl.textContent = dir;
    lastDir = dir;
  }
  const eng = `${String(Math.round(maxProx * 100)).padStart(2, '0')}%`;
  if (eng !== lastEng) {
    engEl.textContent = eng;
    lastEng = eng;
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
