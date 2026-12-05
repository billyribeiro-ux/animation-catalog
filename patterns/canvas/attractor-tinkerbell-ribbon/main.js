/**
 * Tinkerbell attractor. Three orbits iterate
 *   x <- x^2 - y^2 + a*x + b*y      y <- 2*x*y + c*x + d*y
 * with the classic Tinkerbell constants, plotting pastel pixels that settle into delicate
 * ribboned loops. The whole drawing turns and breathes slowly, and a gentle exponential fade
 * keeps the silk from saturating.
 */

// --- Tunables ---------------------------------------------------------------------------------
const A = 0.9; // map constant a
const B = -0.6013; // map constant b
const C = 2.0; // map constant c
const D = 0.5; // map constant d
const ORBITS = 3; // concurrent trajectories
const POINTS_PER_FRAME = 2600; // pixels plotted per frame across all orbits
const FADE_TAU = 7; // seconds for plotted ink to decay to 1/e
const TURN_SPEED = 0.12; // rad/s of the whole drawing
const BREATHE = 0.09; // peak scale breathing, as a fraction
const BREATHE_SPEED = 0.55; // rad/s of the breathing
const FIT = 0.42; // attractor radius as a share of the min dimension
const CX_FRAC = 0.58; // attractor centre as a share of the stage width, right of the copy
const CY_FRAC = 0.5;
const RESET_RADIUS = 12; // orbits that wander past this are reseeded
const WARM_POINTS = 12000; // points plotted once before the first frame
const PALETTE = ['#f2a9c4', '#c7b8f5', '#a9e8cd', '#f5e3b3', '#a9c9f5', '#f6b8a8', '#d9f2b8'];
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const thetaReadout = document.querySelector('[data-theta]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const BG_FILL = 'rgba(18, 13, 23, ';

const orbits = [];
// start every orbit inside the attractor's basin: starts like (0.27, 0.2) fall off it and
// spend a quarter of their time on far excursions, which both stray over the page and
// inflate the measured radius that fits the ribbon
for (let i = 0; i < ORBITS; i++) {
  orbits.push({ x: 0.1 + i * 0.02, y: 0.1 + i * 0.015, tick: i * 11, seed: i + 1 });
}

let width = 2;
let height = 2;
let cx = 1;
let cy = 1;
let bound = 2.2; // attractor radius measured during warm-up
let fitX = 0; // attractor centre measured during warm-up
let fitY = 0;
let totalPoints = 0;

function layout() {
  const w = Math.max(2, stage.clientWidth);
  const h = Math.max(2, stage.clientHeight);
  if (w === width && h === height) return;
  width = w;
  height = h;
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  cx = width * CX_FRAC;
  cy = height * CY_FRAC;
  ctx.fillStyle = '#120d17';
  ctx.fillRect(0, 0, width, height);
}

function step(p) {
  const nx = p.x * p.x - p.y * p.y + A * p.x + B * p.y;
  const ny = 2 * p.x * p.y + C * p.x + D * p.y;
  p.x = nx;
  p.y = ny;
  p.tick++;
  if (!Number.isFinite(p.x) || !Number.isFinite(p.y) || Math.abs(p.x) > RESET_RADIUS || Math.abs(p.y) > RESET_RADIUS) {
    p.x = 0.1 + p.seed * 0.02;
    p.y = 0.1 + p.seed * 0.015;
  }
}

function plot(p, count, cosR, sinR, scale) {
  let band = -1;
  for (let i = 0; i < count; i++) {
    step(p);
    const b = ((p.tick / 34) | 0) % PALETTE.length;
    if (b !== band) {
      band = b;
      ctx.fillStyle = PALETTE[b];
    }
    const lx = p.x - fitX;
    const ly = p.y - fitY;
    const rx = lx * cosR - ly * sinR;
    const ry = lx * sinR + ly * cosR;
    ctx.fillRect(cx + rx * scale, cy + ry * scale, 1, 1);
  }
}

function render(dt, now) {
  layout();
  ctx.fillStyle = BG_FILL + (1 - Math.exp(-dt / FADE_TAU)).toFixed(4) + ')';
  ctx.fillRect(0, 0, width, height);
  const rot = now * TURN_SPEED;
  const scale = ((Math.min(width, height) * FIT) / bound) * (1 + BREATHE * Math.sin(now * BREATHE_SPEED));
  const cosR = Math.cos(rot);
  const sinR = Math.sin(rot);
  const per = POINTS_PER_FRAME / ORBITS;
  ctx.globalAlpha = 0.85;
  for (let i = 0; i < ORBITS; i++) {
    plot(orbits[i], i === ORBITS - 1 ? POINTS_PER_FRAME - per * (ORBITS - 1) : per, cosR, sinR, scale);
  }
  ctx.globalAlpha = 1;
  totalPoints += POINTS_PER_FRAME;
  const deg = Math.round(((rot * 180) / Math.PI) % 360);
  thetaReadout.textContent = String((deg + 360) % 360).padStart(3, '0') + '°';
}

layout();

// Warm up: settle the orbits, measure the attractor's centre and radius (transients and
// reseeds would fool a running maximum), then ink it so the first captured frame already
// shows the loops.
{
  for (let i = 0; i < 4000; i++) {
    step(orbits[i % ORBITS]);
  }
  const MEASURE = 6000;
  const xs = new Float64Array(MEASURE);
  const ys = new Float64Array(MEASURE);
  let sx = 0;
  let sy = 0;
  for (let i = 0; i < MEASURE; i++) {
    const p = orbits[i % ORBITS];
    step(p);
    xs[i] = p.x;
    ys[i] = p.y;
    sx += p.x;
    sy += p.y;
  }
  fitX = sx / MEASURE;
  fitY = sy / MEASURE;
  let r = 0;
  for (let i = 0; i < MEASURE; i++) {
    const d = Math.hypot(xs[i] - fitX, ys[i] - fitY);
    if (d > r) r = d;
  }
  bound = Math.min(2.6, Math.max(1.2, r * 1.25));
  const scale = (Math.min(width, height) * FIT) / bound;
  const per = Math.floor(WARM_POINTS / ORBITS);
  ctx.globalAlpha = 0.85;
  for (let i = 0; i < ORBITS; i++) {
    plot(orbits[i], i === ORBITS - 1 ? WARM_POINTS - per * (ORBITS - 1) : per, 1, 0, scale);
  }
  ctx.globalAlpha = 1;
}
totalPoints = WARM_POINTS;

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.12, (now - last) / 1000);
  last = now;
  render(dt, now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.addEventListener('resize', layout);
