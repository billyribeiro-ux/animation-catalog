/**
 * The Thomas cyclically symmetric attractor (x' = -b*x + sin y, cyclically) weaves itself
 * on cream paper. The trajectory is integrated with RK4 into a ring buffer; every frame
 * the whole weave is re-projected while the sheet slowly turns and stroked as four
 * depth-bucketed olive polylines. Fading uses destination-out so the canvas stays
 * transparent over the paper, and nothing is allocated inside the frame loop.
 */

// --- Tunables ---------------------------------------------------------------------------------
const B = 0.19; // sub-critical damping; smaller b means a looser weave
const DT = 0.02; // simulated seconds per RK4 step
const PLOT_RATE = 420; // RK4 steps per second
const PLOT_CAP = 460; // steps per frame, hard cap for the software renderer
const RIB_N = 700; // weave length in points
const DECAY = 0.45; // per-second fade of old thread
const THREAD = [
  'rgba(138, 148, 85, 0.16)', // far depth bucket
  'rgba(107, 117, 55, 0.3)',
  'rgba(72, 84, 30, 0.45)',
  'rgba(52, 62, 18, 0.62)', // nearest
];
const DEPTH_SPAN = 4.6; // world units of depth that span the buckets
const YAW_RATE = 0.24; // rad/s
const PITCH_MID = 0.9; // rad
const PITCH_SWING = 0.3; // rad
const PITCH_WOBBLE = 0.17; // rad/s
const INK_SCALE = 0.5; // canvas backing resolution vs CSS size
const CX_FRAC = 0.62; // attractor centre as a share of the stage width
const CY_FRAC = 0.5;
const FIT = 0.62; // attractor span as a share of the short stage side
const WORLD_R = 4.5; // attractor radius in world units
const WARM_FRAMES = 220;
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
  ctx.clearRect(0, 0, W, H);
}

// Orbit state, integrated in place.
let X = 1.1;
let Y = 1.1;
let Z = -0.2;
const K1 = new Float64Array(3);
const K2 = new Float64Array(3);
const K3 = new Float64Array(3);
const K4 = new Float64Array(3);

function deriv(out, x, y, z) {
  out[0] = -B * x + Math.sin(y);
  out[1] = -B * y + Math.sin(z);
  out[2] = -B * z + Math.sin(x);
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
    X = 1.1;
    Y = 1.1;
    Z = -0.2;
  }
}

// Ring buffer of recent 3D points, plus a scratch buffer for projected screen coords.
const RIB = new Float32Array(RIB_N * 3);
const PR = new Float32Array(RIB_N * 3);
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
  ctx.globalCompositeOperation = 'destination-out';
  ctx.globalAlpha = 1 - Math.exp(-dt * DECAY);
  ctx.fillRect(0, 0, W, H);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
}

function drawWeave() {
  const yaw = simT * YAW_RATE;
  const pitch = PITCH_MID + Math.sin(simT * PITCH_WOBBLE) * PITCH_SWING;
  const cyaw = Math.cos(yaw);
  const syaw = Math.sin(yaw);
  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);
  const start = (ribHead - ribCount + RIB_N) % RIB_N;
  for (let s = 0; s < ribCount; s++) {
    const idx = (start + s) % RIB_N;
    const x = RIB[idx * 3];
    const y = RIB[idx * 3 + 1];
    const z = RIB[idx * 3 + 2];
    const x1 = x * cyaw + z * syaw;
    const z1 = z * cyaw - x * syaw;
    const y2 = y * cp - z1 * sp;
    const z2 = y * sp + z1 * cp;
    let nd = 0.5 + z2 / DEPTH_SPAN;
    let bkt = Math.round(nd * (THREAD.length - 1));
    if (bkt < 0) bkt = 0;
    else if (bkt > THREAD.length - 1) bkt = THREAD.length - 1;
    PR[idx * 3] = cx + x1 * SC;
    PR[idx * 3 + 1] = cy - y2 * SC;
    PR[idx * 3 + 2] = bkt;
  }
  ctx.lineWidth = 1.3;
  ctx.lineJoin = 'round';
  for (let b = 0; b < THREAD.length; b++) {
    ctx.beginPath();
    let open = false;
    for (let s = 0; s < ribCount - 1; s++) {
      const i0 = (start + s) % RIB_N;
      const i1 = (i0 + 1) % RIB_N;
      const seg = Math.round((PR[i0 * 3 + 2] + PR[i1 * 3 + 2]) / 2);
      if (seg !== b) {
        open = false;
        continue;
      }
      if (!open) {
        ctx.moveTo(PR[i0 * 3], PR[i0 * 3 + 1]);
        open = true;
      }
      ctx.lineTo(PR[i1 * 3], PR[i1 * 3 + 1]);
    }
    ctx.strokeStyle = THREAD[b];
    ctx.stroke();
  }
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
  const dt = Math.min(1, Math.max(0.001, (now - last) / 1000));
  last = now;
  simT += dt;
  fade(dt);
  const steps = Math.max(6, Math.min(PLOT_CAP, Math.round(dt * PLOT_RATE)));
  for (let s = 0; s < steps; s++) {
    rk4Step();
    push();
  }
  drawWeave();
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
    drawWeave();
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
