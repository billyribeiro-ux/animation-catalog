/**
 * The Rössler attractor accumulates itself as glowing dust. Each frame integrates a few
 * hundred RK4 steps and plots one small rectangle per step onto a half-resolution canvas
 * that keeps fading toward the background, so the spiral band glows by density. Points
 * pick their colour from a precomputed cyan-to-amber ramp indexed by height, and the whole
 * plane tilts and turns on one clock advanced per frame.
 */

// --- Tunables ---------------------------------------------------------------------------------
const A = 0.2;
const B = 0.2;
const C = 5.7;
const DT = 0.008; // simulated seconds per RK4 step
const PLOT_RATE = 360; // RK4 steps per second
const PLOT_CAP = 400; // steps per frame, hard cap for the software renderer
const DECAY = 0.75; // per-second fade toward the background
const BG = '#04090d';
const LOW = [56, 199, 255]; // cyan in the flat part of the band
const MID = [232, 238, 214]; // almost white where the band lifts
const HIGH = [255, 176, 64]; // amber on the z spikes
const Z_SPAN = 14; // world height that spans the colour ramp
const TILT = 1.18; // rad, how far the camera looks down on the spiral
const YAW_RATE = 0.16; // rad/s, slow turn of the whole plane
const CENTER = [0.2, -0.9, 2.4]; // recentred so the band fills the frame
const INK_SCALE = 0.5; // canvas backing resolution vs CSS size
const CX_FRAC = 0.62; // attractor centre as a share of the stage width
const CY_FRAC = 0.54;
const FIT = 0.46; // band radius as a share of the short stage side
const WORLD_R = 11.5; // spiral radius in world units
const WARM_FRAMES = 80;
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const hud = {
  x: document.querySelector('[data-x]'),
  y: document.querySelector('[data-y]'),
  z: document.querySelector('[data-z]'),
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
  SC = (Math.min(W, H) * FIT) / WORLD_R;
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
}

// Colour ramp indexed by height, built once.
const RAMP_N = 24;
const RAMP_C = new Array(RAMP_N);
const RAMP_A = new Array(RAMP_N);
for (let k = 0; k < RAMP_N; k++) {
  const u = k / (RAMP_N - 1);
  const lo = u < 0.5 ? LOW : MID;
  const hi = u < 0.5 ? MID : HIGH;
  const f = u < 0.5 ? u * 2 : (u - 0.5) * 2;
  const r = Math.round(lo[0] + (hi[0] - lo[0]) * f);
  const g = Math.round(lo[1] + (hi[1] - lo[1]) * f);
  const b = Math.round(lo[2] + (hi[2] - lo[2]) * f);
  RAMP_C[k] = 'rgb(' + r + ', ' + g + ', ' + b + ')';
  RAMP_A[k] = 0.24 + 0.22 * u;
}

// Orbit state, integrated in place.
let X = 0.5;
let Y = 1.2;
let Z = 0.3;
const K1 = new Float64Array(3);
const K2 = new Float64Array(3);
const K3 = new Float64Array(3);
const K4 = new Float64Array(3);

function deriv(out, x, y, z) {
  out[0] = -(y + z);
  out[1] = x + A * y;
  out[2] = B + z * (x - C);
}

function rk4Step() {
  deriv(K1, X, Y, Z);
  deriv(K2, X + (DT / 2) * K1[0], Y + (DT / 2) * K1[1], Z + (DT / 2) * K1[2]);
  deriv(K3, X + (DT / 2) * K2[0], Y + (DT / 2) * K2[1], Z + (DT / 2) * K2[2]);
  deriv(K4, X + DT * K3[0], Y + DT * K3[1], Z + DT * K3[2]);
  X += (DT / 6) * (K1[0] + 2 * K2[0] + 2 * K3[0] + K4[0]);
  Y += (DT / 6) * (K1[1] + 2 * K2[1] + 2 * K3[1] + K4[1]);
  Z += (DT / 6) * (K1[2] + 2 * K2[2] + 2 * K3[2] + K4[2]);
  if (!isFinite(X)) {
    X = 0.5;
    Y = 1.2;
    Z = 0.3;
  }
}

let simT = 0;

function fade(dt) {
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1 - Math.exp(-dt * DECAY);
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
  ctx.globalAlpha = 1;
}

function plot(dt) {
  const n = Math.max(6, Math.min(PLOT_CAP, Math.round(dt * PLOT_RATE)));
  const yaw = simT * YAW_RATE;
  const cyaw = Math.cos(yaw);
  const syaw = Math.sin(yaw);
  const cp = Math.cos(TILT);
  const sp = Math.sin(TILT);
  ctx.globalCompositeOperation = 'lighter';
  for (let s = 0; s < n; s++) {
    rk4Step();
    const x = X - CENTER[0];
    const y = Y - CENTER[1];
    const z = Z - CENTER[2];
    const x1 = x * cyaw + z * syaw;
    const z1 = z * cyaw - x * syaw;
    const y2 = y * cp - z1 * sp;
    let t = z / Z_SPAN;
    if (t < 0) t = 0;
    else if (t > 1) t = 1;
    const k = (t * (RAMP_N - 1)) | 0;
    ctx.globalAlpha = RAMP_A[k];
    ctx.fillStyle = RAMP_C[k];
    ctx.fillRect(cx + x1 * SC, cy - y2 * SC, 1.4, 1.4);
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
}

function hudUpdate() {
  hud.x.textContent = X.toFixed(3);
  hud.y.textContent = Y.toFixed(3);
  hud.z.textContent = Z.toFixed(3);
  hud.t.textContent = simT.toFixed(1);
}

let frames = 0;
let last = performance.now();

function frame(now) {
  const dt = Math.min(0.5, Math.max(0.001, (now - last) / 1000));
  last = now;
  simT += dt;
  fade(dt);
  plot(dt);
  if ((frames++ & 3) === 0) hudUpdate();
  requestAnimationFrame(frame);
}

function warm() {
  for (let i = 0; i < WARM_FRAMES; i++) {
    simT += 1 / 60;
    fade(1 / 60);
    plot(1 / 60);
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
