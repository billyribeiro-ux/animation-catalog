/**
 * Autumn leaves caught in a ground-level vortex eddy, seen from the side. Each leaf orbits
 * a slowly wandering eye on an elliptical track, climbs as it nears the core, and tumbles
 * around its long axis; dust motes ride the same field for density. Warm dusk background
 * with a leaf-littered ground strip is pre-rendered once.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LEAF_COUNT = 58;
const MOTE_COUNT = 44;
const SPIN_BASE = 0.85; // orbit rad/s at mid radius, faster toward the core
const LIFT = 0.2;       // share of height a core leaf climbs
const EDDY_DRIFT = 0.05; // how far the eye wanders, share of width
const TINTS = ['#d98e32', '#c96a2a', '#e3b23c', '#b4552d', '#a34424'];
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;

function mulberry(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const gustEl = document.querySelector('[data-gust]');
const aloftEl = document.querySelector('[data-aloft]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let unit = 1;
let bg = null;
const leaves = {
  th: new Float32Array(LEAF_COUNT),
  dist: new Float32Array(LEAF_COUNT),
  wob: new Float32Array(LEAF_COUNT),
  size: new Float32Array(LEAF_COUNT),
  rot: new Float32Array(LEAF_COUNT),
  spin: new Float32Array(LEAF_COUNT),
  tum: new Float32Array(LEAF_COUNT),
  tumSpd: new Float32Array(LEAF_COUNT),
  tint: new Uint8Array(LEAF_COUNT),
};
const motes = {
  th: new Float32Array(MOTE_COUNT),
  dist: new Float32Array(MOTE_COUNT),
  wob: new Float32Array(MOTE_COUNT),
};
const recycle = mulberry(777);

function leafPath(g, s) {
  g.moveTo(0, -s);
  g.quadraticCurveTo(s * 0.72, -s * 0.32, s * 0.52, s * 0.38);
  g.quadraticCurveTo(s * 0.28, s * 0.82, 0, s);
  g.quadraticCurveTo(-s * 0.28, s * 0.82, -s * 0.52, s * 0.38);
  g.quadraticCurveTo(-s * 0.72, -s * 0.32, 0, -s);
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  unit = Math.max(0.7, Math.min(1.3, Math.min(width / 1280, height / 720)));

  bg = document.createElement('canvas');
  bg.width = canvas.width;
  bg.height = canvas.height;
  const g = bg.getContext('2d');
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  const sky = g.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, '#f8ecd2');
  sky.addColorStop(0.6, '#f1d9ae');
  sky.addColorStop(1, '#e9c795');
  g.fillStyle = sky;
  g.fillRect(0, 0, width, height);
  const sun = g.createRadialGradient(width * 0.7, height * 0.14, 0, width * 0.7, height * 0.14, width * 0.45);
  sun.addColorStop(0, 'rgba(255, 246, 216, 0.85)');
  sun.addColorStop(1, 'rgba(255, 246, 216, 0)');
  g.fillStyle = sun;
  g.fillRect(0, 0, width, height);

  const groundY = height * 0.86;
  g.fillStyle = '#77502e';
  g.fillRect(0, groundY, width, height - groundY);
  const litter = mulberry(61);
  const specks = ['#5e3d20', '#8a5a2e', '#c99640', '#a34424'];
  for (let i = 0; i < 130; i++) {
    const x = litter() * width;
    const y = groundY + litter() * (height - groundY);
    const s = (3 + litter() * 6) * unit;
    g.save();
    g.translate(x, y);
    g.rotate(litter() * TAU);
    g.globalAlpha = 0.5 + litter() * 0.4;
    g.fillStyle = specks[Math.floor(litter() * specks.length)];
    g.beginPath();
    g.ellipse(0, 0, s, s * 0.42, 0, 0, TAU);
    g.fill();
    g.restore();
  }
  g.globalAlpha = 1;
  const vig = g.createRadialGradient(width / 2, height * 0.42, height * 0.32, width / 2, height * 0.5, Math.max(width, height) * 0.8);
  vig.addColorStop(0, 'rgba(90, 50, 20, 0)');
  vig.addColorStop(1, 'rgba(90, 50, 20, 0.16)');
  g.fillStyle = vig;
  g.fillRect(0, 0, width, height);

  const rand = mulberry(31);
  for (let i = 0; i < LEAF_COUNT; i++) {
    leaves.th[i] = rand() * TAU;
    leaves.dist[i] = 0.08 + rand() * 0.86;
    leaves.wob[i] = rand() * TAU;
    leaves.size[i] = (7.5 + rand() * 6.5) * unit;
    leaves.rot[i] = rand() * TAU;
    leaves.spin[i] = (rand() - 0.5) * 3.2;
    leaves.tum[i] = rand() * TAU;
    leaves.tumSpd[i] = 1.2 + rand() * 2.2;
    leaves.tint[i] = Math.floor(rand() * TINTS.length);
  }
  for (let i = 0; i < MOTE_COUNT; i++) {
    motes.th[i] = rand() * TAU;
    motes.dist[i] = 0.05 + rand() * 0.6;
    motes.wob[i] = rand() * TAU;
  }
}

function drawSwirl(now) {
  const t = now / 1000;
  const dt = Math.min(0.2, Math.max(0, t - last));
  last = t;

  ctx.drawImage(bg, 0, 0, width, height);

  const eyeX = width * (0.5 + Math.sin(t * 0.13) * EDDY_DRIFT);
  const eyeY = height * 0.52 + Math.cos(t * 0.09) * height * 0.02;
  const liftH = height * LIFT;
  let gust = 0;

  // Dust motes: one batched path.
  ctx.beginPath();
  for (let i = 0; i < MOTE_COUNT; i++) {
    motes.th[i] += dt * SPIN_BASE * 1.7 * (0.32 + 0.9 / (motes.dist[i] + 0.3));
    motes.dist[i] += dt * (Math.sin(t * 0.26 + motes.wob[i]) * 0.13);
    if (motes.dist[i] > 0.7) motes.dist[i] = 0.06;
    if (motes.dist[i] < 0.04) motes.dist[i] = 0.04;
    const sx = Math.cos(motes.th[i]);
    const sy = Math.sin(motes.th[i]);
    const px = eyeX + sx * motes.dist[i] * width * 0.36;
    const py = eyeY + sy * motes.dist[i] * height * 0.15 - liftH * Math.pow(1 - motes.dist[i], 1.7);
    ctx.moveTo(px + 1.4, py);
    ctx.arc(px, py, 1.4, 0, TAU);
  }
  ctx.fillStyle = 'rgba(255, 240, 210, 0.3)';
  ctx.fill();

  let aloft = 0;
  for (let i = 0; i < LEAF_COUNT; i++) {
    leaves.th[i] += dt * SPIN_BASE * (0.32 + 0.9 / (leaves.dist[i] + 0.3));
    leaves.dist[i] += dt * (Math.sin(t * 0.21 + leaves.wob[i]) * 0.11 + 0.015);
    if (leaves.dist[i] > 1) {
      leaves.dist[i] = 0.08 + recycle() * 0.22;
      leaves.wob[i] = recycle() * TAU;
    }
    if (leaves.dist[i] < 0.05) leaves.dist[i] = 0.05;
    leaves.rot[i] += leaves.spin[i] * (1 + 1.2 / (leaves.dist[i] + 0.4)) * dt;
    leaves.tum[i] += leaves.tumSpd[i] * dt;

    const sx = Math.cos(leaves.th[i]);
    const sy = Math.sin(leaves.th[i]);
    const px = eyeX + sx * leaves.dist[i] * width * 0.36;
    const py = eyeY + sy * leaves.dist[i] * height * 0.15 - liftH * Math.pow(1 - leaves.dist[i], 1.7);
    const depth = 0.72 + 0.5 * ((sy + 1) / 2);
    const squash = Math.max(0.3, Math.abs(Math.cos(leaves.tum[i])));
    const s = leaves.size[i] * depth;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(leaves.rot[i]);
    ctx.scale(squash, 1);
    ctx.globalAlpha = 0.5 + 0.5 * ((sy + 1) / 2);
    ctx.fillStyle = TINTS[leaves.tint[i]];
    ctx.beginPath();
    leafPath(ctx, s);
    ctx.fill();
    ctx.strokeStyle = 'rgba(96, 48, 20, 0.4)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.55);
    ctx.lineTo(0, s * 0.8);
    ctx.stroke();
    ctx.restore();
    aloft++;
  }
  ctx.globalAlpha = 1;

  gust = 3.4 + 2.6 * (0.5 + 0.5 * Math.sin(t * 0.21)) + 0.9 * Math.sin(t * 0.53);
  uiClock += dt;
  if (uiClock > 0.12) {
    uiClock = 0;
    gustEl.textContent = gust.toFixed(1) + ' m/s';
    aloftEl.textContent = String(aloft);
  }
}

let last = 0;
let uiClock = 1;
const render = drawSwirl;

layout();
new ResizeObserver(layout).observe(hero);

function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
