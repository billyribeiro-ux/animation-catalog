/**
 * Rotating 3D torus of dots on a 2D canvas.
 *
 * Evaluates a parametric torus grid with continuous poloidal flow around the tube, transforms
 * vertices and surface normals through 3D rotation matrices, and draws dots back-to-front using
 * zero-allocation depth bucketing with directional lighting and depth-cued radii.
 */

// --- Tunables ---------------------------------------------------------------------------------
const MAJOR_R = 1.68; // radius from torus center to tube center
const MINOR_R = 0.69; // radius of the tube
const U_STEPS = 68; // rings around the major circle
const V_STEPS = 28; // dots around each minor cross-section
const CAMERA_Z = 5.4; // viewer distance along Z
const SPEED_Y = 0.78; // yaw rotation radians per second
const SPEED_X = 0.48; // pitch rotation radians per second
const FLOW_SPEED = 0.95; // poloidal drift speed around the tube
const DOT_BASE = 5.2; // base dot radius at front depth
// ---------------------------------------------------------------------------------------------

const COUNT = U_STEPS * V_STEPS;
const BUCKETS = 28;
const TWO_PI = Math.PI * 2;

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const countEl = document.querySelector('[data-count]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
countEl.textContent = String(COUNT);

// Precompute parametric angles and typed-array render buffers (zero GC per frame).
const uAngles = new Float32Array(COUNT);
const vAngles = new Float32Array(COUNT);
const projX = new Float32Array(COUNT);
const projY = new Float32Array(COUNT);
const projR = new Float32Array(COUNT);
const projShade = new Uint8Array(COUNT);
const bucketHead = new Int32Array(BUCKETS);
const nextNode = new Int32Array(COUNT);

let pIdx = 0;
for (let iu = 0; iu < U_STEPS; iu++) {
  const u = (iu / U_STEPS) * TWO_PI;
  for (let iv = 0; iv < V_STEPS; iv++) {
    uAngles[pIdx] = u;
    vAngles[pIdx] = (iv / V_STEPS) * TWO_PI;
    pIdx++;
  }
}

// Precompute 16 shading colors from deep shadow indigo -> cyan rim -> bright warm gold/white.
const SHADE_COLORS = [];
for (let i = 0; i < 16; i++) {
  const f = i / 15;
  let r, g, b;
  if (f < 0.45) {
    const k = f / 0.45;
    r = Math.round(28 + k * 42);
    g = Math.round(44 + k * 140);
    b = Math.round(92 + k * 155);
  } else if (f < 0.8) {
    const k = (f - 0.45) / 0.35;
    r = Math.round(70 + k * 165);
    g = Math.round(184 + k * 45);
    b = Math.round(247 - k * 100);
  } else {
    const k = (f - 0.8) / 0.2;
    r = Math.round(235 + k * 20);
    g = Math.round(229 + k * 21);
    b = Math.round(147 + k * 98);
  }
  const alpha = (0.22 + f * 0.78).toFixed(2);
  SHADE_COLORS.push(`rgba(${r},${g},${b},${alpha})`);
}

let width = 1;
let height = 1;
let centerX = 0;
let centerY = 0;
let scalePx = 180;
let glow = null;
let pointerX = 0;
let pointerY = 0;
const startAt = performance.now();

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  centerX = width >= 900 ? width * 0.68 : width * 0.5;
  centerY = height * 0.5;
  scalePx = Math.min(width * 0.44, height * 0.56) * 0.68;

  glow = ctx.createRadialGradient(centerX, centerY, 0, centerX, centerY, scalePx * 1.45);
  glow.addColorStop(0, 'rgba(79, 209, 255, 0.14)');
  glow.addColorStop(0.5, 'rgba(245, 184, 65, 0.05)');
  glow.addColorStop(1, 'rgba(7, 9, 17, 0)');
}

function render(t) {
  ctx.fillStyle = '#070911';
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  const rx = 0.72 + t * SPEED_X + pointerY * 0.5;
  const ry = 0.4 + t * SPEED_Y + pointerX * 0.65;
  const flow = t * FLOW_SPEED;

  const cx = Math.cos(rx), sx = Math.sin(rx);
  const cy = Math.cos(ry), sy = Math.sin(ry);
  const lx = 0.48, ly = 0.58, lz = 0.66; // key light direction
  const maxExtent = MAJOR_R + MINOR_R;

  bucketHead.fill(-1);

  for (let i = 0; i < COUNT; i++) {
    const u = uAngles[i];
    const v = vAngles[i] + flow;
    const cu = Math.cos(u), su = Math.sin(u);
    const cv = Math.cos(v), sv = Math.sin(v);

    const ring = MAJOR_R + MINOR_R * cv;
    const x0 = ring * cu;
    const y0 = ring * su;
    const z0 = MINOR_R * sv;

    // Surface normal at (u, v).
    const nx0 = cv * cu;
    const ny0 = cv * su;
    const nz0 = sv;

    // Rotate position and normal by X then Y.
    const y1 = y0 * cx - z0 * sx;
    const z1 = y0 * sx + z0 * cx;
    const x2 = x0 * cy + z1 * sy;
    const z2 = -x0 * sy + z1 * cy;

    const ny1 = ny0 * cx - nz0 * sx;
    const nz1 = ny0 * sx + nz0 * cx;
    const nx2 = nx0 * cy + nz1 * sy;
    const nz2 = -nx0 * sy + nz1 * cy;

    const persp = 2.4 / (CAMERA_Z - z2);
    projX[i] = centerX + x2 * persp * scalePx;
    projY[i] = centerY - y1 * persp * scalePx;

    const depthNorm = Math.max(0, Math.min(1, (z2 + maxExtent) / (2 * maxExtent)));
    const light = Math.max(0, nx2 * lx + ny1 * ly + nz2 * lz);
    const shade = Math.max(0, Math.min(1, depthNorm * 0.55 + light * 0.62 - 0.1));
    projR[i] = Math.max(0.9, DOT_BASE * persp * (0.45 + depthNorm * 0.85));
    projShade[i] = Math.min(15, Math.floor(shade * 16));

    const b = Math.min(BUCKETS - 1, Math.floor(depthNorm * BUCKETS));
    nextNode[i] = bucketHead[b];
    bucketHead[b] = i;
  }

  // Draw buckets back-to-front (0 = farthest, BUCKETS - 1 = nearest).
  for (let b = 0; b < BUCKETS; b++) {
    let idx = bucketHead[b];
    while (idx !== -1) {
      ctx.fillStyle = SHADE_COLORS[projShade[idx]];
      ctx.beginPath();
      ctx.arc(projX[idx], projY[idx], projR[idx], 0, TWO_PI);
      ctx.fill();
      idx = nextNode[idx];
    }
  }
}

window.addEventListener('pointermove', (event) => {
  pointerX = (event.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
  pointerY = (event.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
});

new ResizeObserver(layout).observe(hero);
layout();
render(0);

function frame(now) {
  render((now - startAt) / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
