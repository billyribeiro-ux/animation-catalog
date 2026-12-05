/**
 * The Ikeda optical-cavity map at mu = 0.9 accumulates into nested glowing galaxies.
 * Every frame iterates the map a few hundred times and plots one tiny rectangle per pass
 * on a half-resolution canvas that fades with destination-out, so the arms glow by
 * density over the CSS vignette. Every few seconds the orbit reseeds near the attractor,
 * and the transient ray spirals inward in view. A pre-rendered glow sprite is blitted
 * behind the core, so no gradients are created inside the frame loop.
 */

// --- Tunables ---------------------------------------------------------------------------------
const MU = 0.9; // cavity coupling; 0.9 gives the nested spiral arms
const PLOT_RATE = 1300; // map iterations per second
const PLOT_CAP = 1350; // iterations per frame, hard cap for the software renderer
const DECAY = 0.7; // per-second fade of old light
const RESEED = 3.2; // seconds between fresh inward-spiralling rays
const BURST_FRAMES = 66; // frames a fresh ray stays bright while it spirals in
const INNER = [255, 227, 174]; // pale gold at the core
const MIDG = [216, 154, 78]; // amber arms
const OUTER = [122, 74, 32]; // dim rim
const SPARK_EVERY = 37; // one brighter grain every N passes
const SPARK = [255, 244, 214];
const RAMP_N = 24;
const PLOT_ROT_RATE = 0.2; // rad/s, drift of the whole galaxy field
const RADIUS_SPAN = 1.62; // world units from the centre that span the ramp
const CENTER = [0.68, -0.66]; // attractor centroid
const INK_SCALE = 0.5; // canvas backing resolution vs CSS size
const CX_FRAC = 0.56; // attractor centre as a share of the stage width
const CY_FRAC = 0.52;
const FIT = 0.52; // attractor span as a share of the short stage side
const WARM_FRAMES = 500;
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const hud = {
  phase: document.querySelector('[data-phase]'),
  iter: document.querySelector('[data-iter]'),
  t: document.querySelector('[data-t]'),
};

let W = 2;
let H = 2;
let cx = 1;
let cy = 1;
let SC = 1;

function layout() {
  const w = Math.max(2, stage.clientWidth);
  const h = Math.max(2, stage.clientHeight);
  W = Math.max(2, Math.round(w * INK_SCALE));
  H = Math.max(2, Math.round(h * INK_SCALE));
  canvas.width = W;
  canvas.height = H;
  cx = W * CX_FRAC;
  cy = H * CY_FRAC;
  SC = (Math.min(W, H) * FIT) / RADIUS_SPAN;
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  ctx.clearRect(0, 0, W, H);
}

// Colour ramp indexed by distance from the attractor centre, built once.
const RAMP_C = new Array(RAMP_N);
const RAMP_A = new Array(RAMP_N);
for (let k = 0; k < RAMP_N; k++) {
  const u = k / (RAMP_N - 1);
  const lo = u < 0.5 ? INNER : MIDG;
  const hi = u < 0.5 ? MIDG : OUTER;
  const f = u < 0.5 ? u * 2 : (u - 0.5) * 2;
  const r = Math.round(lo[0] + (hi[0] - lo[0]) * f);
  const g = Math.round(lo[1] + (hi[1] - lo[1]) * f);
  const b = Math.round(lo[2] + (hi[2] - lo[2]) * f);
  RAMP_C[k] = 'rgb(' + r + ', ' + g + ', ' + b + ')';
  RAMP_A[k] = 0.22 + 0.07 * u;
}

// One soft glow sprite, drawn once and blitted every frame.
const SPRITE = document.createElement('canvas');
SPRITE.width = 64;
SPRITE.height = 64;
const sctx = SPRITE.getContext('2d');
const grad = sctx.createRadialGradient(32, 32, 0, 32, 32, 32);
grad.addColorStop(0, 'rgba(255, 224, 160, 0.5)');
grad.addColorStop(0.45, 'rgba(216, 154, 78, 0.16)');
grad.addColorStop(1, 'rgba(216, 154, 78, 0)');
sctx.fillStyle = grad;
sctx.fillRect(0, 0, 64, 64);

// Orbit state, iterated in place.
let U = 0.2;
let V = 0.2;
let prevU = 0;
let prevV = 0;
let stuck = 0;
let burst = 0; // frames remaining in the bright inward-spiralling ray
let iterTotal = 0;
let simT = 0;

function reseed() {
  const r = 0.25 + 0.75 * ((cycles * 0.618) % 1);
  const th = cycles * 2.399;
  U = CENTER[0] + RADIUS_SPAN * 0.72 * r * Math.cos(th);
  V = CENTER[1] + RADIUS_SPAN * 0.72 * r * Math.sin(th);
  stuck = 0;
  burst = BURST_FRAMES;
}
let cycles = 0;

function step() {
  prevU = U;
  prevV = V;
  const t = 0.4 - 6 / (1 + U * U + V * V);
  const nu = 1 + MU * (U * Math.cos(t) - V * Math.sin(t));
  const nv = MU * (U * Math.sin(t) + V * Math.cos(t));
  U = nu;
  V = nv;
  iterTotal++;
  if (!isFinite(U)) {
    cycles++;
    reseed();
    return;
  }
  // a converged beam is stuck: fold in a fresh ray instead
  if (Math.abs(U - prevU) + Math.abs(V - prevV) < 1e-12) stuck++;
  else stuck = 0;
  if (stuck > 60) {
    cycles++;
    reseed();
  }
}

function fade(dt) {
  ctx.globalCompositeOperation = 'destination-out';
  ctx.globalAlpha = 1 - Math.exp(-dt * DECAY);
  ctx.fillRect(0, 0, W, H);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
}

function plot(dt) {
  const n = Math.max(6, Math.min(PLOT_CAP, Math.round(dt * PLOT_RATE)));
  const rot = simT * PLOT_ROT_RATE;
  const cr = Math.cos(rot);
  const sr = Math.sin(rot);
  const ray = burst > 0;
  const d = ray ? 2 : 1; // the fresh ray lands as 2x2 grains so it reads over the dust
  ctx.globalCompositeOperation = 'lighter';
  for (let s = 0; s < n; s++) {
    step();
    const dx = U - CENTER[0];
    const dy = V - CENTER[1];
    const rx = dx * cr - dy * sr;
    const ry = dx * sr + dy * cr;
    let t = Math.sqrt(dx * dx + dy * dy) / RADIUS_SPAN;
    if (t < 0) t = 0;
    else if (t > 1) t = 1;
    const k = (t * (RAMP_N - 1)) | 0;
    ctx.globalAlpha = Math.min(1, RAMP_A[k] + (ray ? 0.22 : 0));
    if (iterTotal % SPARK_EVERY === 0) {
      ctx.fillStyle = 'rgb(' + SPARK[0] + ', ' + SPARK[1] + ', ' + SPARK[2] + ')';
      ctx.globalAlpha = ray ? 0.65 : 0.5;
    } else {
      ctx.fillStyle = RAMP_C[k];
    }
    ctx.fillRect(cx + rx * SC, cy - ry * SC, d, d);
  }
  // soft core glow behind the arms
  const size = (0.2 + 0.03 * Math.sin(simT * 0.8)) * H;
  ctx.globalAlpha = (0.15 + 0.04 * Math.sin(simT * 0.5)) * (ray ? 1.6 : 1);
  ctx.drawImage(SPRITE, cx - size / 2, cy - size / 2, size, size);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
}

function hudUpdate() {
  hud.phase.textContent = (0.4 - 6 / (1 + U * U + V * V)).toFixed(3);
  hud.iter.textContent = String(iterTotal);
  hud.t.textContent = simT.toFixed(1);
}

let frames = 0;
let last = performance.now();
let lastCycle = 0;

function frame(now) {
  const dt = Math.min(1, Math.max(0.001, (now - last) / 1000));
  last = now;
  simT += dt;
  const cycle = Math.floor(simT / RESEED);
  if (cycle !== lastCycle) {
    lastCycle = cycle;
    cycles++;
    reseed();
  }
  fade(dt);
  if (burst > 0) burst--;
  plot(dt);
  if ((frames++ & 3) === 0) hudUpdate();
  requestAnimationFrame(frame);
}

function warm() {
  // six times the live plot rate, so the full attractor is on screen before first paint
  for (let i = 0; i < WARM_FRAMES; i++) {
    simT += 1 / 60;
    fade(1 / 60);
    plot(1 / 6);
  }
  hudUpdate();
}

new ResizeObserver(() => {
  layout();
  warm();
}).observe(stage);

layout();
warm();
requestAnimationFrame(frame);
