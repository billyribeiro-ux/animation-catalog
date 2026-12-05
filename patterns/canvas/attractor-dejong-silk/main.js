/**
 * Peter de Jong attractor as morphing ink. The map's four constants glide between presets
 * while points are plotted onto a half-resolution canvas that keeps fading back to the
 * paper colour, so the fold lines read as living silk. One clock advanced per frame drives
 * the morph; a synchronous warm start fills the page before the first paint.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PRESETS = [
  { k: [-0.827, -1.637, 1.659, -0.943], ink: [35, 32, 67] }, // sweeping folds, indigo
  { k: [1.56, 1.02, 1.34, -1.71], ink: [63, 20, 32] }, // dense silk knot, oxblood
  { k: [1.173, 1.497, -1.541, 1.345], ink: [18, 54, 49] }, // fine full-frame web, teal
  { k: [1.4, -2.3, 2.4, -2.1], ink: [57, 41, 15] }, // loops with a dense core, sepia
];
const MORPH_CYCLE = 20; // seconds for one full pass across all presets
const PLOT_RATE = 2400; // dots added per second
const PLOT_CAP = 1400; // dots per frame, hard cap for the software renderer
const DOT_ALPHA = 0.28; // opacity of one ink dot; lower is silkier
const DECAY = 0.16; // per-second rate old ink sinks back into the paper
const PAPER = '#f5f1e8';
const INK_SCALE = 0.5; // canvas backing resolution vs CSS size; lower is softer
const CX_FRAC = 0.585; // attractor centre as a share of the stage width
const CY_FRAC = 0.52;
const FIT = 0.455; // attractor span as a share of the short stage side
const WORLD_R = 2.05; // the map never leaves [-2, 2]
const WARM_FRAMES = 500;
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const hud = {
  a: document.querySelector('[data-a]'),
  b: document.querySelector('[data-b]'),
  c: document.querySelector('[data-c]'),
  d: document.querySelector('[data-d]'),
  fold: document.querySelector('[data-fold]'),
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
  SC = (Math.min(W, H) * FIT) / WORLD_R;
  ctx.globalAlpha = 1;
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, W, H);
}

// The orbit state persists; the map folds it wherever the current constants send it.
let px = 0.12;
let py = -0.34;
let simT = 0;
let ka = PRESETS[0].k[0];
let kb = PRESETS[0].k[1];
let kc = PRESETS[0].k[2];
let kd = PRESETS[0].k[3];
let ink = 'rgb(35, 32, 67)';

const lerp = (a, b, f) => a + (b - a) * f;
const smoother = (f) => f * f * f * (f * (f * 6 - 15) + 10);

function morph() {
  const phase = ((simT / MORPH_CYCLE) * PRESETS.length) % PRESETS.length;
  const i = Math.floor(phase) % PRESETS.length;
  const j = (i + 1) % PRESETS.length;
  const f = smoother(phase - Math.floor(phase));
  const A = PRESETS[i].k;
  const B = PRESETS[j].k;
  ka = lerp(A[0], B[0], f);
  kb = lerp(A[1], B[1], f);
  kc = lerp(A[2], B[2], f);
  kd = lerp(A[3], B[3], f);
  const ia = PRESETS[i].ink;
  const ib = PRESETS[j].ink;
  ink = 'rgb(' + Math.round(lerp(ia[0], ib[0], f)) + ', ' + Math.round(lerp(ia[1], ib[1], f)) + ', ' + Math.round(lerp(ia[2], ib[2], f)) + ')';
  return i;
}

function fade(dt) {
  ctx.globalAlpha = 1 - Math.exp(-dt * DECAY);
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, W, H);
  ctx.globalAlpha = 1;
}

function plot(dt) {
  const n = Math.max(6, Math.min(PLOT_CAP, Math.round(dt * PLOT_RATE)));
  ctx.globalAlpha = DOT_ALPHA;
  ctx.fillStyle = ink;
  for (let s = 0; s < n; s++) {
    const nx = Math.sin(ka * py) - Math.cos(kb * px);
    const ny = Math.sin(kc * px) - Math.cos(kd * py);
    px = nx;
    py = ny;
    ctx.fillRect(cx + px * SC, cy - py * SC, 1, 1);
  }
  ctx.globalAlpha = 1;
}

function hudUpdate(current) {
  hud.a.textContent = ka.toFixed(3);
  hud.b.textContent = kb.toFixed(3);
  hud.c.textContent = kc.toFixed(3);
  hud.d.textContent = kd.toFixed(3);
  hud.fold.textContent = (current + 1) + ' / ' + PRESETS.length;
}

let frames = 0;
let last = performance.now();

function frame(now) {
  const dt = Math.min(1, Math.max(0.001, (now - last) / 1000));
  last = now;
  simT += dt;
  const current = morph();
  fade(dt);
  plot(dt);
  if ((frames++ & 3) === 0) hudUpdate(current);
  requestAnimationFrame(frame);
}

function warm() {
  for (let i = 0; i < WARM_FRAMES; i++) {
    simT += 1 / 60;
    morph();
    fade(1 / 60);
    plot(1 / 60);
  }
  hudUpdate(0);
}

new ResizeObserver(() => {
  layout();
  warm();
}).observe(stage);

layout();
warm();
requestAnimationFrame(frame);
