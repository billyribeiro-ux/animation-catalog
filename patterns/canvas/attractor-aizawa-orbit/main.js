/**
 * The Aizawa attractor, integrated with RK4 and drawn as a depth-shaded ribbon. The last
 * RIB_N points live in a ring buffer and are re-projected every frame while the view
 * tumbles, so the ribbon rotates as one body and the canvas's slow fade leaves a comet
 * tail behind it. Depth quantises into a precomputed colour ramp, so the frame loop
 * allocates nothing and the software renderer only blits small rectangles.
 */

// --- Tunables ---------------------------------------------------------------------------------
const P = { a: 1.135, b: 0.847, d: 1.468, c: 0.737, e: 0.132, f: 0.04, h: 0.648, g: 0.23, i: 0.021 };
const DT = 0.012; // simulated seconds per RK4 step
const PLOT_RATE = 320; // RK4 steps per second
const PLOT_CAP = 360; // steps per frame, hard cap for the software renderer
const RIB_N = 560; // ribbon length in points
const DECAY = 0.85; // per-second fade toward the background
const BG = '#0d0a17';
const FAR = [43, 28, 82]; // deep violet for the far side of the ribbon
const MID = [141, 62, 201]; // orchid at mid depth
const NEAR = [255, 179, 230]; // pale rose up close
const YAW_RATE = 0.33; // rad/s, the slow tumble
const PITCH_MID = 1.08; // rad
const PITCH_SWING = 0.28; // rad of pitch wobble
const PITCH_WOBBLE = 0.13; // rad/s
const CENTER = [0, 0, 0.85]; // attractor centroid
const DEPTH_SPAN = 1.15; // world units of depth around CENTER that span the ramp
const INK_SCALE = 0.5; // canvas backing resolution vs CSS size
const CX_FRAC = 0.6; // attractor centre as a share of the stage width
const CY_FRAC = 0.5;
const FIT = 0.46; // attractor span as a share of the short stage side
const WORLD_R = 1.25; // attractor radius around CENTER
const WARM_FRAMES = 80;
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const hud = {
  x: document.querySelector('[data-x]'),
  y: document.querySelector('[data-y]'),
  z: document.querySelector('[data-z]'),
  ring: document.querySelector('[data-ring]'),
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

// Depth ramp: quantised once, indexed per point, so no strings are built in the loop.
const RAMP_N = 24;
const RAMP_C = new Array(RAMP_N);
const RAMP_A = new Array(RAMP_N);
for (let k = 0; k < RAMP_N; k++) {
  const u = k / (RAMP_N - 1);
  const lo = u < 0.5 ? FAR : MID;
  const hi = u < 0.5 ? MID : NEAR;
  const f = u < 0.5 ? u * 2 : (u - 0.5) * 2;
  const r = Math.round(lo[0] + (hi[0] - lo[0]) * f);
  const g = Math.round(lo[1] + (hi[1] - lo[1]) * f);
  const b = Math.round(lo[2] + (hi[2] - lo[2]) * f);
  RAMP_C[k] = 'rgb(' + r + ', ' + g + ', ' + b + ')';
  RAMP_A[k] = 0.1 + 0.42 * u;
}

// Orbit state, integrated in place.
let X = 0.1;
let Y = 0;
let Z = 0;
const K1 = new Float64Array(3);
const K2 = new Float64Array(3);
const K3 = new Float64Array(3);
const K4 = new Float64Array(3);

function deriv(out, x, y, z) {
  out[0] = (z - P.b) * x - P.d * y;
  out[1] = P.c * x + P.f * y;
  out[2] = P.g + P.a * z - (z * z * z) / 3 - (x * x + y * y) * (1 + P.h * z) + P.i * z * x * x * x;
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
    X = 0.1;
    Y = 0;
    Z = 0;
  }
}

// Ring buffer of recent 3D points; the whole ribbon is re-projected every frame.
const RIB = new Float32Array(RIB_N * 3);
let ribHead = 0;
let ribCount = 0;

function push() {
  const i = ribHead * 3;
  RIB[i] = X;
  RIB[i + 1] = Y;
  RIB[i + 2] = Z;
  ribHead = (ribHead + 1) % RIB_N;
  if (ribCount < RIB_N) ribCount++;
}

let simT = 0;

function fade(dt) {
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1 - Math.exp(-dt * DECAY);
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
  ctx.globalAlpha = 1;
}

function drawRibbon() {
  const yaw = simT * YAW_RATE;
  const pitch = PITCH_MID + Math.sin(simT * PITCH_WOBBLE) * PITCH_SWING;
  const cyaw = Math.cos(yaw);
  const syaw = Math.sin(yaw);
  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);
  const start = (ribHead - ribCount + RIB_N) % RIB_N;
  ctx.globalCompositeOperation = 'lighter';
  for (let s = 0; s < ribCount; s++) {
    const idx = (start + s) % RIB_N;
    const x = RIB[idx * 3] - CENTER[0];
    const y = RIB[idx * 3 + 1] - CENTER[1];
    const z = RIB[idx * 3 + 2] - CENTER[2];
    const x1 = x * cyaw + z * syaw;
    const z1 = z * cyaw - x * syaw;
    const y2 = y * cp - z1 * sp;
    const z2 = y * sp + z1 * cp;
    let nd = 0.5 + z2 / DEPTH_SPAN;
    if (nd < 0) nd = 0;
    else if (nd > 1) nd = 1;
    const k = (nd * (RAMP_N - 1)) | 0;
    ctx.globalAlpha = RAMP_A[k];
    ctx.fillStyle = RAMP_C[k];
    ctx.fillRect(cx + x1 * SC, cy - y2 * SC, 1.3, 1.3);
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
}

function hudUpdate() {
  hud.x.textContent = X.toFixed(3);
  hud.y.textContent = Y.toFixed(3);
  hud.z.textContent = Z.toFixed(3);
  hud.ring.textContent = String(ribCount);
  hud.t.textContent = simT.toFixed(1);
}

let frames = 0;
let last = performance.now();

function frame(now) {
  const dt = Math.min(0.5, Math.max(0.001, (now - last) / 1000));
  last = now;
  simT += dt;
  fade(dt);
  const steps = Math.max(6, Math.min(PLOT_CAP, Math.round(dt * PLOT_RATE)));
  for (let s = 0; s < steps; s++) {
    rk4Step();
    push();
  }
  drawRibbon();
  if ((frames++ & 3) === 0) hudUpdate();
  requestAnimationFrame(frame);
}

function warm() {
  for (let i = 0; i < WARM_FRAMES; i++) {
    simT += 1 / 60;
    fade(1 / 60);
    const steps = Math.max(6, Math.min(PLOT_CAP, Math.round((1 / 60) * PLOT_RATE)));
    for (let s = 0; s < steps; s++) {
      rk4Step();
      push();
    }
    drawRibbon();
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
