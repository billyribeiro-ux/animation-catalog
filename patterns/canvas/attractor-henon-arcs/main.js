/**
 * The Henon map drawn as shimmering arcs. The parameter a glides on a sine wave between
 * near-order and full chaos; every frame iterates the map a few hundred times, appends
 * the points to a ring buffer, and strokes the whole trail as three recency-bucketed
 * polylines whose alphas breathe with a slow sine. Fading uses destination-out so the
 * canvas stays transparent over the graphite background.
 */

// --- Tunables ---------------------------------------------------------------------------------
const B = 0.3; // classic Henon coupling
const A_MID = 1.24; // sweep centre
const A_AMP = 0.16; // sweep amplitude: a runs over [1.08, 1.40]
const SWEEP_PERIOD = 26; // seconds per full order-to-chaos-to-order sweep
const PLOT_RATE = 300; // map iterations per second
const PLOT_CAP = 340; // iterations per frame, hard cap for the software renderer
const RIB_N = 240; // trail length in points
const DECAY = 0.55; // per-second fade of old arcs
const ARC = [
  'rgba(215, 227, 238, 0.1)', // oldest third of the trail
  'rgba(215, 227, 238, 0.26)',
  'rgba(226, 236, 245, 0.5)', // freshest
];
const SHIMMER = 0.16; // share of alpha the breathing modulates
const SHIMMER_RATE = 2.3; // rad/s
const INK_SCALE = 0.5; // canvas backing resolution vs CSS size
const CX_FRAC = 0.65; // attractor centre as a share of the stage width
const CY_FRAC = 0.5;
const CENTER = [0.25, 0.05]; // the attractor's rough centroid
const WARM_FRAMES = 80;
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const hud = {
  av: document.querySelector('[data-av]'),
  iter: document.querySelector('[data-iter]'),
  phase: document.querySelector('[data-phase]'),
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
  // fit the attractor's known extent: x spans about [-1.6, 1.6], y about [-0.6, 0.6]
  SC = Math.min(W * 0.21, H * 0.5);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  ctx.clearRect(0, 0, W, H);
}

// Orbit state, iterated in place.
let X = 0.1;
let Y = 0.3;
let cycles = 0;
let iterTotal = 0;
let simT = 0;

function reseed() {
  cycles++;
  X = 0.62 * Math.sin(cycles * 2.4);
  Y = 0.35 * Math.cos(cycles * 1.7);
}

function currentA() {
  return A_MID + A_AMP * Math.sin((Math.PI * 2 * simT) / SWEEP_PERIOD);
}

function step() {
  const nx = 1 - currentA() * X * X + Y;
  const ny = B * X;
  X = nx;
  Y = ny;
  iterTotal++;
  if (!isFinite(X) || Math.abs(X) > 3) reseed();
}

// Ring buffer of recent 2D points.
const RIB = new Float32Array(RIB_N * 2);
let ribHead = 0;
let ribCount = 0;

function push() {
  const i = ribHead * 2;
  RIB[i] = X;
  RIB[i + 1] = Y;
  ribHead = (ribHead + 1) % RIB_N;
  if (ribCount < RIB_N) ribCount++;
}

function fade(dt) {
  ctx.globalCompositeOperation = 'destination-out';
  ctx.globalAlpha = 1 - Math.exp(-dt * DECAY);
  ctx.fillRect(0, 0, W, H);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
}

function drawArcs() {
  const start = (ribHead - ribCount + RIB_N) % RIB_N;
  const nb = ARC.length;
  ctx.lineWidth = 1;
  ctx.lineJoin = 'round';
  for (let b = 0; b < nb; b++) {
    ctx.globalAlpha = 1 - SHIMMER + SHIMMER * (0.5 + 0.5 * Math.sin(simT * SHIMMER_RATE + b * 1.1));
    ctx.beginPath();
    let open = false;
    const from = Math.floor(((ribCount - 1) * b) / nb);
    const to = Math.floor(((ribCount - 1) * (b + 1)) / nb);
    for (let s = from; s < to; s++) {
      const i0 = (start + s) % RIB_N;
      const i1 = (start + s + 1) % RIB_N;
      if (!open) {
        ctx.moveTo(cx + (RIB[i0 * 2] - CENTER[0]) * SC, cy - (RIB[i0 * 2 + 1] - CENTER[1]) * SC);
        open = true;
      }
      ctx.lineTo(cx + (RIB[i1 * 2] - CENTER[0]) * SC, cy - (RIB[i1 * 2 + 1] - CENTER[1]) * SC);
    }
    ctx.strokeStyle = ARC[b];
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function hudUpdate() {
  hud.av.textContent = currentA().toFixed(4);
  hud.iter.textContent = String(iterTotal);
  const phase = Math.round(((simT % SWEEP_PERIOD) / SWEEP_PERIOD) * 100);
  hud.phase.textContent = String(phase).padStart(2, '0');
}

let frames = 0;
let last = performance.now();

function frame(now) {
  const dt = Math.min(0.5, Math.max(0.001, (now - last) / 1000));
  const prev = simT;
  last = now;
  simT += dt;
  // reseed once per sweep so each cycle shows fresh transient arcs
  if (Math.floor(prev / SWEEP_PERIOD) !== Math.floor(simT / SWEEP_PERIOD)) reseed();
  fade(dt);
  const steps = Math.max(6, Math.min(PLOT_CAP, Math.round(dt * PLOT_RATE)));
  for (let s = 0; s < steps; s++) {
    step();
    push();
  }
  drawArcs();
  if ((frames++ & 3) === 0) hudUpdate();
  requestAnimationFrame(frame);
}

function warm() {
  for (let i = 0; i < WARM_FRAMES; i++) {
    simT += 1 / 60;
    fade(1 / 60);
    const steps = Math.max(6, Math.min(PLOT_CAP, Math.round((1 / 60) * PLOT_RATE)));
    for (let s = 0; s < steps; s++) {
      step();
      push();
    }
    drawArcs();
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
