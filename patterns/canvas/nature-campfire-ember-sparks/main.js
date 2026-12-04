/**
 * Campfire embers. The hearth is a static scene (night backdrop, stone ring, crossed logs);
 * a pulsing warm glow and a wobbling set of flame tongues are blitted over it, and the embers
 * themselves are computed per frame straight from the wall clock: ember k has a seeded spawn
 * point, buoyancy, sway frequency and phase, so its whole arc — rise, spiral, flicker, fade —
 * is a pure function of t. Occasional "pops" kick a small burst of faster embers sideways,
 * and gray smoke wisps drift up above the flames.
 */

// --- Tunables ---------------------------------------------------------------------------------
const EMBER_EVERY = 0.05; // seconds between steady embers
const EMBER_LIFE = 4.6; // seconds a steady ember flies
const POP_EVERY = 1.4; // seconds between ember pops
const POP_COUNT = 8; // embers per pop
const SMOKE_EVERY = 0.62; // seconds between smoke wisps
const SMOKE_LIFE = 7.5; // seconds a wisp drifts
const TONGUES = 5; // flame tongues drawn over the hearth
const READOUT_EVERY = 0.2; // seconds between readout refreshes
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const TAU = Math.PI * 2;
const EMBER_COLS = ['#fff0b8', '#ffcf6e', '#ff9a3c', '#f26a2a', '#c24422'];

function rnd(k, salt) {
  let x = (Math.imul(k ^ 0x9e3779b9, 374761393) + Math.imul(salt ^ 0x85ebca6b, 668265263)) | 0;
  x = Math.imul(x ^ (x >>> 13), 1274126177);
  x ^= x >>> 16;
  return (x >>> 0) / 4294967296;
}

function makeGlow(size, stops) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [at, col] of stops) grad.addColorStop(at, col);
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
}

// Sprites, built once.
const glowWide = makeGlow(256, [
  [0, 'rgba(255, 138, 60, 0.34)'],
  [0.4, 'rgba(255, 110, 40, 0.13)'],
  [1, 'rgba(255, 90, 30, 0)'],
]);
const glowCore = makeGlow(128, [
  [0, 'rgba(255, 236, 180, 0.85)'],
  [0.45, 'rgba(255, 170, 80, 0.4)'],
  [1, 'rgba(255, 140, 60, 0)'],
]);
const flameSprite = makeGlow(128, [
  [0, 'rgba(255, 244, 200, 0.95)'],
  [0.35, 'rgba(255, 176, 64, 0.62)'],
  [0.75, 'rgba(255, 96, 30, 0.16)'],
  [1, 'rgba(255, 80, 20, 0)'],
]);
const emberSprite = makeGlow(32, [
  [0, 'rgba(255, 226, 160, 0.95)'],
  [0.4, 'rgba(255, 150, 60, 0.4)'],
  [1, 'rgba(255, 110, 40, 0)'],
]);
const smokeSprite = makeGlow(128, [
  [0, 'rgba(168, 168, 186, 0.4)'],
  [0.6, 'rgba(150, 150, 172, 0.14)'],
  [1, 'rgba(140, 140, 164, 0)'],
]);

let width = 1;
let height = 1;
let scene = null;
let fireX = 0;
let baseY = 0;
let fireW = 0;
let fireH = 0;

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const unit = Math.min(width / 1280, height / 720);
  fireX = width * 0.33;
  baseY = height * 0.76;
  fireW = Math.max(90, 170 * unit * 1.4);
  fireH = fireW * 1.5;

  // Static hearth scene: night gradient, forest line, floor, stone ring and crossed logs.
  scene = document.createElement('canvas');
  scene.width = canvas.width;
  scene.height = canvas.height;
  const g = scene.getContext('2d');
  g.scale(DPR, DPR);
  const sky = g.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, '#070a12');
  sky.addColorStop(0.55, '#0d0a08');
  sky.addColorStop(1, '#150e08');
  g.fillStyle = sky;
  g.fillRect(0, 0, width, height);
  // distant pines
  g.fillStyle = '#0a0d14';
  for (let i = 0; i < 34; i++) {
    const tx = rnd(i, 21) * width;
    const th = (0.1 + rnd(i, 22) * 0.14) * height;
    const tw = th * 0.34;
    g.beginPath();
    g.moveTo(tx, height * 0.62 - th);
    g.lineTo(tx + tw, height * 0.62);
    g.lineTo(tx - tw, height * 0.62);
    g.closePath();
    g.fill();
  }
  g.fillStyle = '#080a10';
  g.fillRect(0, height * 0.6, width, height * 0.4);
  // warm floor wash under the hearth
  const wash = g.createRadialGradient(fireX, baseY, 0, fireX, baseY, fireW * 4);
  wash.addColorStop(0, 'rgba(120, 62, 24, 0.4)');
  wash.addColorStop(0.5, 'rgba(90, 44, 18, 0.16)');
  wash.addColorStop(1, 'rgba(60, 28, 12, 0)');
  g.fillStyle = wash;
  g.fillRect(0, 0, width, height);
  // stone ring
  for (let i = 0; i < 11; i++) {
    const ang = Math.PI * (0.08 + (i / 10) * 0.84);
    const sx = fireX + Math.cos(ang) * fireW * 1.25;
    const sy = baseY + Math.sin(ang) * fireW * 0.32 + fireW * 0.12;
    const sw = fireW * (0.3 + rnd(i, 31) * 0.16);
    g.fillStyle = i % 2 ? '#2f2b27' : '#39342e';
    g.beginPath();
    g.ellipse(sx, sy, sw * 0.5, sw * 0.3, 0, 0, TAU);
    g.fill();
    g.fillStyle = 'rgba(255, 190, 120, 0.06)';
    g.beginPath();
    g.ellipse(sx, sy - sw * 0.1, sw * 0.4, sw * 0.16, 0, 0, TAU);
    g.fill();
  }
  // crossed logs
  const logs = [
    [-1.1, 0.1, 0.42],
    [1.0, -0.06, 0.38],
    [-0.15, 0.22, 0.3],
  ];
  for (const [lx, ly, lw] of logs) {
    g.save();
    g.translate(fireX + lx * fireW * 0.5, baseY + ly * fireW * 0.3);
    g.rotate(lx * 0.5);
    const len = fireW * 2.1;
    const rad = fireW * lw * 0.42;
    g.fillStyle = '#2b1a10';
    g.beginPath();
    g.roundRect(-len / 2, -rad, len, rad * 2, rad * 0.6);
    g.fill();
    g.fillStyle = '#4a2c18';
    g.beginPath();
    g.ellipse(len / 2 - rad * 0.2, 0, rad * 0.42, rad * 0.82, 0, 0, TAU);
    g.fill();
    g.strokeStyle = 'rgba(255, 170, 100, 0.16)';
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(-len / 2 + rad, -rad * 0.45);
    g.lineTo(len / 2 - rad * 1.2, -rad * 0.45);
    g.stroke();
    g.restore();
  }
  // glowing coal bed
  const coals = makeGlow(64, [
    [0, 'rgba(255, 120, 40, 0.85)'],
    [0.5, 'rgba(255, 70, 20, 0.35)'],
    [1, 'rgba(255, 60, 20, 0)'],
  ]);
  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 7; i++) {
    const cx = fireX + (rnd(i, 41) - 0.5) * fireW * 1.1;
    const cy = baseY + fireW * 0.18 + rnd(i, 42) * fireW * 0.1;
    const cs = fireW * (0.24 + rnd(i, 43) * 0.2);
    g.globalAlpha = 0.5 + rnd(i, 44) * 0.4;
    g.drawImage(coals, cx - cs / 2, cy - cs / 2, cs, cs);
  }
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
}

function drawEmber(x, y, size, alpha, colIdx) {
  const gs = size * 7;
  ctx.globalAlpha = alpha;
  ctx.drawImage(emberSprite, x - gs / 2, y - gs / 2, gs, gs);
  ctx.fillStyle = EMBER_COLS[colIdx];
  const core = Math.max(0.9, size * 0.6);
  ctx.fillRect(x - core / 2, y - core / 2, core, core);
}

function frame(nowMs) {
  const t = nowMs / 1000;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(scene, 0, 0);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  // Pulsing hearth light, wide then core.
  ctx.globalCompositeOperation = 'lighter';
  const pulse = 1 + 0.05 * Math.sin(t * 2.1) + 0.03 * Math.sin(t * 3.7);
  const wide = fireW * 4.6 * pulse;
  ctx.globalAlpha = 0.36 + 0.06 * Math.sin(t * 5.3);
  ctx.drawImage(glowWide, fireX - wide / 2, baseY - wide * 0.42, wide, wide * 0.84);
  const core = fireW * 2.2 * (1 + 0.09 * Math.sin(t * 6.4));
  ctx.globalAlpha = 0.8;
  ctx.drawImage(glowCore, fireX - core / 2, baseY - core * 0.6, core, core * 1.1);

  // Flame tongues: five wobbling teardrops.
  for (let i = 0; i < TONGUES; i++) {
    const fx = fireX + (i - (TONGUES - 1) / 2) * fireW * 0.26 + Math.sin(t * 2.4 + i * 2.2) * fireW * 0.04;
    const sx = fireW * 0.44 * (1 + 0.16 * Math.sin(t * 6.1 + i * 1.7));
    const sy = fireH * (0.85 + 0.45 * rnd(i, 51)) * (1 + 0.2 * Math.sin(t * 7.3 + i * 2.9));
    ctx.globalAlpha = 0.55 + 0.14 * Math.sin(t * 9.1 + i * 1.1);
    ctx.drawImage(flameSprite, fx - sx / 2, baseY - sy * 0.74, sx, sy);
  }
  ctx.globalCompositeOperation = 'source-over';

  // Smoke wisps above the flames.
  const qEnd = Math.floor(t / SMOKE_EVERY);
  for (let q = Math.max(0, qEnd - Math.ceil(SMOKE_LIFE / SMOKE_EVERY)); q <= qEnd; q++) {
    const a = t - q * SMOKE_EVERY;
    if (a <= 0 || a >= SMOKE_LIFE) continue;
    const lifeF = a / SMOKE_LIFE;
    const sx0 = fireX + (rnd(q, 61) - 0.5) * fireW * 0.7;
    const drift = 14 + rnd(q, 62) * 26;
    const x = sx0 + Math.sin(a * 0.55 + rnd(q, 63) * TAU) * fireW * 0.3 + a * drift * 0.4;
    const y = baseY - fireH * 0.9 - a * (24 + rnd(q, 64) * 14) - 4 * a * a * 0.4;
    const size = fireW * (0.7 + lifeF * 2.2);
    ctx.globalAlpha = 0.05 + 0.05 * Math.sin(lifeF * Math.PI);
    ctx.drawImage(smokeSprite, x - size / 2, y - size / 2, size, size * 0.9);
  }

  // Steady embers: pure function of t.
  let aloft = 0;
  const kEnd = Math.floor(t / EMBER_EVERY);
  for (let k = Math.max(1, kEnd - Math.ceil(EMBER_LIFE / EMBER_EVERY)); k <= kEnd; k++) {
    const a = t - k * EMBER_EVERY;
    const lifeS = EMBER_LIFE * (0.72 + rnd(k, 1) * 0.55);
    if (a <= 0 || a >= lifeS) continue;
    aloft++;
    const lifeF = a / lifeS;
    const x0 = fireX + (rnd(k, 2) - 0.5) * fireW * 1.1;
    const v0 = 26 + rnd(k, 3) * 36;
    const buoy = 10 + rnd(k, 4) * 20;
    const y = baseY - fireW * 0.25 - (v0 * a + 0.5 * buoy * a * a);
    const sway = (8 + rnd(k, 5) * 20) * (0.3 + a * 0.16);
    const x = x0 + Math.sin(a * (1.1 + rnd(k, 6) * 1.8) + rnd(k, 7) * TAU) * sway;
    const env = Math.min(1, a / 0.22) * Math.max(0, 1 - Math.max(0, (lifeF - 0.68) / 0.32));
    const flick = 0.72 + 0.28 * Math.sin(a * 21 + rnd(k, 8) * TAU);
    const depth = 0.72 + 0.28 * Math.sin(a * 1.7 + rnd(k, 9) * TAU);
    const size = (1.3 + rnd(k, 10) * 1.8) * depth;
    drawEmber(x, y, size, env * flick, Math.min(4, (lifeF * 5) | 0));
  }

  // Pops: a burst of fast embers flung sideways every couple of seconds.
  const mEnd = Math.floor(t / POP_EVERY);
  for (let m = Math.max(1, mEnd - 2); m <= mEnd; m++) {
    const t0 = m * POP_EVERY + 0.55;
    for (let j = 0; j < POP_COUNT; j++) {
      const s = m * 97 + j;
      const a = t - t0 - rnd(s, 71) * 0.1;
      const lifeS = 1.5 + rnd(s, 72) * 0.9;
      if (a <= 0 || a >= lifeS) continue;
      aloft++;
      const lifeF = a / lifeS;
      const dir = rnd(s, 73) < 0.5 ? -1 : 1;
      const x = fireX + dir * a * (40 + rnd(s, 74) * 90) + Math.sin(a * 9 + rnd(s, 75) * TAU) * 6;
      const y = baseY - fireW * 0.3 - (60 + rnd(s, 76) * 55) * a + 90 * a * a;
      const env = Math.min(1, a / 0.1) * (1 - lifeF);
      drawEmber(x, y, 1.5 + rnd(s, 77) * 1.4, env * (0.7 + 0.3 * Math.sin(a * 30 + s)), Math.min(4, (lifeF * 5) | 0));
    }
  }

  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;

  if (frame.readoutAt === undefined || t - frame.readoutAt > READOUT_EVERY) {
    frame.readoutAt = t;
    tempEl.textContent = String(Math.round(585 + 38 * Math.sin(t * 0.6) + 14 * Math.sin(t * 2.3)));
    emberEl.textContent = String(aloft);
  }
  requestAnimationFrame(frame);
}

const tempEl = document.querySelector('[data-temp]');
const emberEl = document.querySelector('[data-embers]');

new ResizeObserver(layout).observe(hero);
layout();
requestAnimationFrame(frame);
