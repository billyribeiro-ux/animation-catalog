/**
 * Gumowski-Mira attractor. Two orbits iterate the map
 *   x <- y + a(1 - b*y^2)*y + G(x)      y <- -x + G(x_next)
 *   G(x) = mu*x + (1 - mu)*2x^2/(1 + x^2)
 * and the landing pixel of every step is plotted. A slow exponential fade keeps the ink from
 * saturating while mu breathes through its wing-bearing range, so the figure never settles
 * and never repeats.
 */

// --- Tunables ---------------------------------------------------------------------------------
const A = 0.008; // map constant a
const B = 0.0238; // map constant b
const MU_CENTER = 0.72; // centre of the mu breathing range
const MU_RANGE = 0.115; // half-width of the mu breathing range
const MU_SPEED = 0.09; // rad/s of the mu oscillation
const POINTS_PER_FRAME = 2200; // pixels plotted per frame, split across the two orbits
const FADE_TAU = 8; // seconds for plotted ink to decay to 1/e
const FIT = 0.82; // share of the half-min-dimension the wings may span
const EXTENT = 4.5; // map units the fit reserves for the wings
const RESET_RADIUS = 30; // orbits that wander past this are reseeded
const WARM_POINTS = 14000; // points plotted once before the first frame
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const muReadout = document.querySelector('[data-mu]');
const countReadout = document.querySelector('[data-count]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const PALETTE = [
  '#63201c', '#96301b', '#c14a1e', '#e87326', '#f59d44',
  '#f9bd6e', '#fbd59e', '#fde8c8', '#fff6e2', '#ffe0b0',
];
const BANDS = PALETTE.length;

const orbits = [
  { x: 0.14, y: 0.02, tick: 0 },
  { x: -0.44, y: 0.74, tick: 1 },
];

let width = 2;
let height = 2;
let cx = 1;
let cy = 1;
let scale = 90;
let totalPoints = 0;
let fitX = 0; // attractor centre measured during warm-up, in map units
let fitY = 0;
let fitR = EXTENT; // attractor radius measured during warm-up

function layout() {
  const w = Math.max(2, stage.clientWidth);
  const h = Math.max(2, stage.clientHeight);
  if (w === width && h === height) return;
  width = w;
  height = h;
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  cx = width / 2;
  cy = height / 2;
  scale = ((Math.min(width, height) / 2) * FIT) / fitR;
  ctx.fillStyle = '#08090d';
  ctx.fillRect(0, 0, width, height);
}

function G(x, mu) {
  return mu * x + ((1 - mu) * 2 * x * x) / (1 + x * x);
}

function step(p, mu) {
  const nx = p.y + A * (1 - B * p.y * p.y) * p.y + G(p.x, mu);
  const ny = -p.x + G(nx, mu);
  p.x = nx;
  p.y = ny;
  p.tick++;
  if (!Number.isFinite(p.x) || !Number.isFinite(p.y) || Math.abs(p.x) > RESET_RADIUS || Math.abs(p.y) > RESET_RADIUS) {
    p.x = p === orbits[0] ? 0.12 : -0.4;
    p.y = p === orbits[0] ? 0.03 : 0.72;
  }
}

function plot(p, mu, count) {
  let band = -1;
  for (let i = 0; i < count; i++) {
    step(p, mu);
    const dx = p.x - fitX;
    const dy = p.y - fitY;
    const d = Math.sqrt(dx * dx + dy * dy);
    const b = Math.min(BANDS - 1, ((d * BANDS) / fitR) | 0);
    if (b !== band) {
      band = b;
      ctx.fillStyle = PALETTE[b];
    }
    ctx.fillRect(cx + dx * scale, cy + dy * scale, 1, 1);
  }
}

function render(dt, now) {
  layout();
  const mu = MU_CENTER + MU_RANGE * Math.sin(now * MU_SPEED);
  ctx.fillStyle = 'rgba(8, 9, 13, ' + (1 - Math.exp(-dt / FADE_TAU)).toFixed(4) + ')';
  ctx.fillRect(0, 0, width, height);
  const half = POINTS_PER_FRAME >> 1;
  plot(orbits[0], mu, half);
  plot(orbits[1], mu, POINTS_PER_FRAME - half);
  totalPoints += POINTS_PER_FRAME;
  muReadout.textContent = 'μ = ' + mu.toFixed(4);
  countReadout.textContent = String(totalPoints).padStart(8, '0');
}

layout();

// Warm up: settle the orbits, measure the attractor's centre and radius (the figure is not
// centred on the map origin), then ink it so the first captured frame already shows wings.
{
  for (let i = 0; i < 4000; i++) {
    step(orbits[i & 1], MU_CENTER);
  }
  const MEASURE = 6000;
  const xs = new Float64Array(MEASURE);
  const ys = new Float64Array(MEASURE);
  let sx = 0;
  let sy = 0;
  for (let i = 0; i < MEASURE; i++) {
    const p = orbits[i & 1];
    step(p, MU_CENTER);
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
  fitR = Math.max(1, r * 1.3);
  scale = ((Math.min(width, height) / 2) * FIT) / fitR;
  plot(orbits[0], MU_CENTER, WARM_POINTS >> 1);
  plot(orbits[1], MU_CENTER, WARM_POINTS >> 1);
}
totalPoints = WARM_POINTS;
muReadout.textContent = 'μ = ' + MU_CENTER.toFixed(4);
countReadout.textContent = String(totalPoints).padStart(8, '0');

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.12, (now - last) / 1000);
  last = now;
  render(dt, now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.addEventListener('resize', layout);
