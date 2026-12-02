/**
 * Fountain. Particles leave a nozzle within a narrow cone, fly ballistically under gravity,
 * and are drawn as a line from last frame's position to this one's, which turns the stream
 * into streaks. A particle that falls back onto the basin is recycled and leaves a splash:
 * a ripple on the surface and a couple of droplets that hop up and fall back.
 */

// --- Tunables ---------------------------------------------------------------------------------
const EMIT = 620; // particles per second leaving the nozzle
const SPEED = [930, 1030]; // px/s at the nozzle, scaled with the viewport height
const SPREAD = 7.5; // degrees either side of straight up
const GRAVITY = 1100; // px/s², scaled with the viewport height
const TINTS = ['#ffe6b0', '#ffa845']; // pale gold and amber; drawn additively
const NOZZLE = [0.66, 0.9]; // x and y of the nozzle, as shares of the viewport
const POOL = [300, 46]; // radii of the basin ellipse, px, scaled with the viewport height
const DROPLETS = 2; // droplets thrown by each landing
const RIPPLE_EVERY = 3; // one ripple per this many landings
const RIPPLE_LIFE = 0.5; // seconds a ripple lasts
const MAX_JET = 1400;
const MAX_DROPLETS = 700;
const MAX_RIPPLES = 140;
const DPR_CAP = 1.5;
// ---------------------------------------------------------------------------------------------

const MOTION = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0.25 : 1;
const TAU = Math.PI * 2;
const DROPLET_LIFE = 0.45;
const DEG = Math.PI / 180;
const between = (range) => range[0] + Math.random() * (range[1] - range[0]);

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const backdrop = document.querySelector('[data-backdrop]');
const paint = backdrop.getContext('2d');

// Flat particle pools, emptied by swapping in the last element.
const x = new Float32Array(MAX_JET);
const y = new Float32Array(MAX_JET);
const px = new Float32Array(MAX_JET);
const py = new Float32Array(MAX_JET);
const vx = new Float32Array(MAX_JET);
const vy = new Float32Array(MAX_JET);
const tint = new Uint8Array(MAX_JET);
let jet = 0;

const dropX = new Float32Array(MAX_DROPLETS);
const dropY = new Float32Array(MAX_DROPLETS);
const dropVX = new Float32Array(MAX_DROPLETS);
const dropVY = new Float32Array(MAX_DROPLETS);
const dropAge = new Float32Array(MAX_DROPLETS);
let droplets = 0;

const rippleX = new Float32Array(MAX_RIPPLES);
const rippleY = new Float32Array(MAX_RIPPLES);
const rippleAge = new Float32Array(MAX_RIPPLES);
let ripples = 0;

let width = 0;
let height = 0;
let dpr = 1;
let unit = 1; // height / 720
let nozzleX = 0;
let nozzleY = 0;
let poolX = 0;
let poolY = 0;
let poolRX = 1;
let poolRY = 1;
let carry = 0; // fractional particles waiting to be emitted
let landings = 0;

// The basin surface under a point: the upper half of the ellipse, flattening towards its rim.
function surfaceY(atX) {
  const across = (atX - poolX) / poolRX;
  const inside = Math.max(0, 1 - across * across);
  return poolY - poolRY * 0.42 * Math.sqrt(inside);
}

function emit() {
  if (jet >= MAX_JET) return;
  const angle = (Math.random() + Math.random() - 1) * SPREAD * DEG; // denser in the middle
  const speed = between(SPEED) * unit;
  x[jet] = px[jet] = nozzleX;
  y[jet] = py[jet] = nozzleY;
  vx[jet] = Math.sin(angle) * speed;
  vy[jet] = -Math.cos(angle) * speed;
  tint[jet] = Math.random() < 0.62 ? 0 : 1;
  jet++;
}

function splash(atX, atY) {
  if (landings++ % RIPPLE_EVERY === 0 && ripples < MAX_RIPPLES) {
    rippleX[ripples] = atX;
    rippleY[ripples] = atY;
    rippleAge[ripples] = 0;
    ripples++;
  }
  for (let droplet = 0; droplet < DROPLETS && droplets < MAX_DROPLETS; droplet++) {
    dropX[droplets] = atX;
    dropY[droplets] = atY;
    dropVX[droplets] = (Math.random() - 0.5) * 170;
    dropVY[droplets] = -(110 + Math.random() * 170);
    dropAge[droplets] = 0;
    droplets++;
  }
}

function step(dt) {
  const gravity = GRAVITY * unit;
  carry += EMIT * dt;
  while (carry >= 1) {
    carry -= 1;
    emit();
  }

  for (let index = 0; index < jet; index++) {
    px[index] = x[index];
    py[index] = y[index];
    vy[index] += gravity * dt;
    x[index] += vx[index] * dt;
    y[index] += vy[index] * dt;
    if (vy[index] > 0 && y[index] >= surfaceY(x[index])) {
      splash(x[index], surfaceY(x[index]));
      jet--;
      x[index] = x[jet];
      y[index] = y[jet];
      px[index] = px[jet];
      py[index] = py[jet];
      vx[index] = vx[jet];
      vy[index] = vy[jet];
      tint[index] = tint[jet];
      index--;
    }
  }

  for (let index = 0; index < droplets; index++) {
    dropVY[index] += gravity * dt;
    dropX[index] += dropVX[index] * dt;
    dropY[index] += dropVY[index] * dt;
    dropAge[index] += dt;
    if (dropAge[index] >= DROPLET_LIFE) {
      droplets--;
      dropX[index] = dropX[droplets];
      dropY[index] = dropY[droplets];
      dropVX[index] = dropVX[droplets];
      dropVY[index] = dropVY[droplets];
      dropAge[index] = dropAge[droplets];
      index--;
    }
  }

  for (let index = 0; index < ripples; index++) {
    rippleAge[index] += dt;
    if (rippleAge[index] >= RIPPLE_LIFE) {
      ripples--;
      rippleX[index] = rippleX[ripples];
      rippleY[index] = rippleY[ripples];
      rippleAge[index] = rippleAge[ripples];
      index--;
    }
  }
}

function paintBackdrop() {
  // Basin.
  const basin = paint.createRadialGradient(poolX, poolY, 0, poolX, poolY, poolRX);
  basin.addColorStop(0, 'rgba(104, 40, 50, 0.95)');
  basin.addColorStop(1, 'rgba(38, 13, 22, 0.98)');
  paint.fillStyle = basin;
  paint.beginPath();
  paint.ellipse(poolX, poolY, poolRX, poolRY, 0, 0, TAU);
  paint.fill();
  paint.strokeStyle = 'rgba(240, 184, 90, 0.34)';
  paint.lineWidth = 1;
  paint.stroke();
  paint.strokeStyle = 'rgba(255, 226, 180, 0.2)';
  paint.beginPath();
  paint.ellipse(poolX, poolY, poolRX * 0.9, poolRY * 0.78, 0, Math.PI * 1.1, Math.PI * 1.9);
  paint.stroke();

  // Nozzle: a dark plinth with a brass collar.
  const w = 9 * unit;
  const h = 30 * unit;
  paint.fillStyle = '#2a1710';
  paint.fillRect(nozzleX - w, nozzleY - h, w * 2, h + 6 * unit);
  paint.fillStyle = '#e2a24c';
  paint.beginPath();
  paint.ellipse(nozzleX, nozzleY - h, w + 2 * unit, 4 * unit, 0, 0, TAU);
  paint.fill();
  paint.fillStyle = 'rgba(255, 240, 210, 0.75)';
  paint.beginPath();
  paint.ellipse(nozzleX, nozzleY - h - 0.5, w * 0.5, 1.6 * unit, 0, 0, TAU);
  paint.fill();

  // A standing glow where the stream leaves the collar.
  const glow = paint.createRadialGradient(nozzleX, nozzleY - h, 0, nozzleX, nozzleY - h, 74 * unit);
  glow.addColorStop(0, 'rgba(255, 222, 160, 0.42)');
  glow.addColorStop(1, 'rgba(255, 190, 110, 0)');
  paint.fillStyle = glow;
  paint.fillRect(nozzleX - 74 * unit, nozzleY - h - 74 * unit, 148 * unit, 148 * unit);
}

function build() {
  dpr = Math.min(window.devicePixelRatio || 1, DPR_CAP);
  width = hero.clientWidth;
  height = hero.clientHeight;
  if (!width || !height) return;
  for (const layer of [canvas, backdrop]) {
    layer.width = Math.round(width * dpr);
    layer.height = Math.round(height * dpr);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  paint.setTransform(dpr, 0, 0, dpr, 0, 0);
  unit = height / 720;
  nozzleX = NOZZLE[0] * width;
  nozzleY = NOZZLE[1] * height;
  poolX = nozzleX;
  poolY = nozzleY;
  poolRX = POOL[0] * unit;
  poolRY = POOL[1] * unit;
  nozzleY -= 30 * unit; // particles leave the top of the collar
  jet = 0;
  droplets = 0;
  ripples = 0;
  carry = 0;
  paintBackdrop();
  for (let tick = 0; tick < 132; tick++) step(1 / 60); // warm up so the arc is already drawn
}

function draw() {
  ctx.clearRect(0, 0, width, height);
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';

  // Two strokes per tint: a wide faint one for glow and a narrow one for the streak.
  for (let pass = 0; pass < 2; pass++) {
    ctx.lineWidth = pass ? 1.5 : 6 * unit;
    ctx.globalAlpha = pass ? 0.6 : 0.07;
    for (let shade = 0; shade < TINTS.length; shade++) {
      ctx.strokeStyle = TINTS[shade];
      ctx.beginPath();
      for (let index = 0; index < jet; index++) {
        if (tint[index] !== shade) continue;
        ctx.moveTo(px[index], py[index]);
        ctx.lineTo(x[index], y[index]);
      }
      ctx.stroke();
    }
  }

  ctx.strokeStyle = 'rgba(255, 236, 196, 0.85)';
  ctx.lineWidth = 1.4;
  ctx.globalAlpha = 1;
  ctx.beginPath();
  for (let index = 0; index < droplets; index++) {
    ctx.moveTo(dropX[index], dropY[index]);
    ctx.lineTo(dropX[index] - dropVX[index] * 0.014, dropY[index] - dropVY[index] * 0.014);
  }
  ctx.stroke();

  ctx.strokeStyle = 'rgb(255, 214, 150)';
  ctx.lineWidth = 1.1;
  for (let index = 0; index < ripples; index++) {
    const t = rippleAge[index] / RIPPLE_LIFE;
    const radius = (1 - (1 - t) * (1 - t)) * 30 * unit + 1;
    ctx.globalAlpha = (1 - t) * (1 - t) * 0.75;
    ctx.beginPath();
    ctx.ellipse(rippleX[index], rippleY[index], radius, radius * 0.28, 0, 0, TAU);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

let last = performance.now();
function frame(now) {
  const dt = Math.min((now - last) / 1000, 0.05) * MOTION;
  last = now;
  step(dt);
  draw();
  requestAnimationFrame(frame);
}

build();
requestAnimationFrame(frame);
window.addEventListener('resize', build);
