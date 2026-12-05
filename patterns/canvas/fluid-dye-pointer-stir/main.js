/**
 * Pointer-driven dye in a stable-fluids solver (Jos Stam's method).
 *
 * Pointer motion splats dye colour and velocity into a grid; velocity is advected
 * semi-Lagrangian, spun up by vorticity confinement and made divergence-free by a Jacobi
 * pressure solve, then the three dye channels ride the resulting field. The dye image is
 * written to a small ImageData buffer and scaled up by drawImage.
 */

// --- Tunables ---------------------------------------------------------------------------------
const GW = 128; // solver columns
const GH = 72; // solver rows
const ITER = 12; // Jacobi iterations for the pressure solve
const DT = 1 / 60; // fixed solver step
const VORT = 14; // vorticity confinement strength
const SPLAT_GAIN = 5.5; // pointer delta (cells) to velocity (cells/s)
const DYE_PER_EVENT = 0.45; // dye injected per pointer event
const VEL_RADIUS = 2.6; // velocity splat radius, cells
const DYE_RADIUS = 2.3; // dye splat radius, cells
const DISS = 0.996; // dye kept each step
const WARM_STEPS = 55; // solver steps run before the first paint
const PALETTE = [
  [25, 211, 197],
  [255, 79, 163],
  [255, 179, 71],
  [184, 227, 75],
  [138, 107, 255],
  [255, 122, 61],
];
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const SX = GW + 2;
const SIZE = SX * (GH + 2);
const IX = (i, j) => i + SX * j;

let u = new Float32Array(SIZE);
let v = new Float32Array(SIZE);
let u0 = new Float32Array(SIZE);
let v0 = new Float32Array(SIZE);
let press = new Float32Array(SIZE);
let div = new Float32Array(SIZE);
let curlField = new Float32Array(SIZE);
const dye = [new Float32Array(SIZE), new Float32Array(SIZE), new Float32Array(SIZE)];
const dye0 = [new Float32Array(SIZE), new Float32Array(SIZE), new Float32Array(SIZE)];

let W = 1;
let H = 1;
let simCanvas = document.createElement('canvas');
let simCtx = simCanvas.getContext('2d');
let img = null;
const pending = [];
let pointer = { x: -100, y: -100, a: 0, inside: false };

simCanvas.width = GW;
simCanvas.height = GH;
img = simCtx.createImageData(GW, GH);

function layout() {
  W = Math.max(1, stage.clientWidth);
  H = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function setBounds(b, x) {
  for (let i = 1; i <= GW; i++) {
    x[IX(i, 0)] = b === 2 ? -x[IX(i, 1)] : x[IX(i, 1)];
    x[IX(i, GH + 1)] = b === 2 ? -x[IX(i, GH)] : x[IX(i, GH)];
  }
  for (let j = 1; j <= GH; j++) {
    x[IX(0, j)] = b === 1 ? -x[IX(1, j)] : x[IX(1, j)];
    x[IX(GW + 1, j)] = b === 1 ? -x[IX(GW, j)] : x[IX(GW, j)];
  }
  x[IX(0, 0)] = 0.5 * (x[IX(1, 0)] + x[IX(0, 1)]);
  x[IX(0, GH + 1)] = 0.5 * (x[IX(1, GH + 1)] + x[IX(0, GH)]);
  x[IX(GW + 1, 0)] = 0.5 * (x[IX(GW, 0)] + x[IX(GW + 1, 1)]);
  x[IX(GW + 1, GH + 1)] = 0.5 * (x[IX(GW, GH + 1)] + x[IX(GW + 1, GH)]);
}

function linSolve(x, x0) {
  for (let k = 0; k < ITER; k++) {
    for (let j = 1; j <= GH; j++) {
      for (let i = 1; i <= GW; i++) {
        x[IX(i, j)] =
          (x0[IX(i, j)] +
            (x[IX(i - 1, j)] + x[IX(i + 1, j)] + x[IX(i, j - 1)] + x[IX(i, j + 1)])) /
          4;
      }
    }
    setBounds(0, x);
  }
}

function project() {
  for (let j = 1; j <= GH; j++) {
    for (let i = 1; i <= GW; i++) {
      div[IX(i, j)] = -0.5 * (u[IX(i + 1, j)] - u[IX(i - 1, j)] + v[IX(i, j + 1)] - v[IX(i, j - 1)]);
      press[IX(i, j)] = 0;
    }
  }
  setBounds(0, div);
  setBounds(0, press);
  linSolve(press, div);
  for (let j = 1; j <= GH; j++) {
    for (let i = 1; i <= GW; i++) {
      u[IX(i, j)] -= 0.5 * (press[IX(i + 1, j)] - press[IX(i - 1, j)]);
      v[IX(i, j)] -= 0.5 * (press[IX(i, j + 1)] - press[IX(i, j - 1)]);
    }
  }
  setBounds(1, u);
  setBounds(2, v);
}

function vorticity() {
  for (let j = 1; j <= GH; j++) {
    for (let i = 1; i <= GW; i++) {
      curlField[IX(i, j)] =
        0.5 * ((v[IX(i + 1, j)] - v[IX(i - 1, j)]) - (u[IX(i, j + 1)] - u[IX(i, j - 1)]));
    }
  }
  for (let j = 2; j < GH; j++) {
    for (let i = 2; i < GW; i++) {
      const nx = 0.5 * (Math.abs(curlField[IX(i + 1, j)]) - Math.abs(curlField[IX(i - 1, j)]));
      const ny = 0.5 * (Math.abs(curlField[IX(i, j + 1)]) - Math.abs(curlField[IX(i, j - 1)]));
      const len = Math.sqrt(nx * nx + ny * ny) + 1e-5;
      u[IX(i, j)] += VORT * (ny / len) * curlField[IX(i, j)] * DT;
      v[IX(i, j)] -= VORT * (nx / len) * curlField[IX(i, j)] * DT;
    }
  }
}

function advect(b, d, d0, uu, vv) {
  for (let j = 1; j <= GH; j++) {
    for (let i = 1; i <= GW; i++) {
      let x = i - DT * uu[IX(i, j)];
      let y = j - DT * vv[IX(i, j)];
      if (x < 0.5) x = 0.5;
      if (x > GW + 0.5) x = GW + 0.5;
      if (y < 0.5) y = 0.5;
      if (y > GH + 0.5) y = GH + 0.5;
      const i0 = Math.floor(x);
      const j0 = Math.floor(y);
      const s1 = x - i0;
      const s0 = 1 - s1;
      const t1 = y - j0;
      const t0 = 1 - t1;
      d[IX(i, j)] =
        s0 * (t0 * d0[IX(i0, j0)] + t1 * d0[IX(i0, j0 + 1)]) +
        s1 * (t0 * d0[IX(i0 + 1, j0)] + t1 * d0[IX(i0 + 1, j0 + 1)]);
    }
  }
  setBounds(b, d);
}

function splatVel(cx, cy, vx, vy, rad) {
  const r2 = rad * rad;
  const i0 = Math.max(1, Math.floor(cx - rad * 2));
  const i1 = Math.min(GW, Math.ceil(cx + rad * 2));
  const j0 = Math.max(1, Math.floor(cy - rad * 2));
  const j1 = Math.min(GH, Math.ceil(cy + rad * 2));
  for (let j = j0; j <= j1; j++) {
    for (let i = i0; i <= i1; i++) {
      const w = Math.exp(-((i - cx) * (i - cx) + (j - cy) * (j - cy)) / r2);
      u[IX(i, j)] += vx * w;
      v[IX(i, j)] += vy * w;
    }
  }
}

function splatDye(cx, cy, r, g, b, rad) {
  const r2 = rad * rad;
  const i0 = Math.max(1, Math.floor(cx - rad * 2));
  const i1 = Math.min(GW, Math.ceil(cx + rad * 2));
  const j0 = Math.max(1, Math.floor(cy - rad * 2));
  const j1 = Math.min(GH, Math.ceil(cy + rad * 2));
  for (let j = j0; j <= j1; j++) {
    for (let i = i0; i <= i1; i++) {
      const w = Math.exp(-((i - cx) * (i - cx) + (j - cy) * (j - cy)) / r2);
      dye[0][IX(i, j)] += r * w;
      dye[1][IX(i, j)] += g * w;
      dye[2][IX(i, j)] += b * w;
    }
  }
}

function applyPending(now) {
  const colIdx = Math.floor(now / 900) % PALETTE.length;
  const col = PALETTE[colIdx];
  while (pending.length) {
    const s = pending.pop();
    splatVel(s.gx, s.gy, s.vx, s.vy, VEL_RADIUS);
    splatDye(s.gx, s.gy, col[0] * 0.0032 * DYE_PER_EVENT * 10, col[1] * 0.0032 * DYE_PER_EVENT * 10, col[2] * 0.0032 * DYE_PER_EVENT * 10, DYE_RADIUS);
  }
}

function velStep() {
  vorticity();
  project();
  let tmp = u0;
  u0 = u;
  u = tmp;
  tmp = v0;
  v0 = v;
  v = tmp;
  advect(1, u, u0, u0, v0);
  advect(2, v, v0, u0, v0);
  project();
}

function dyeStep() {
  for (let k = 0; k < 3; k++) {
    const tmp = dye0[k];
    dye0[k] = dye[k];
    dye[k] = tmp;
    advect(0, dye[k], dye0[k], u, v);
    const d = dye[k];
    for (let i = 0; i < SIZE; i++) d[i] *= DISS;
  }
}

function render() {
  const d = img.data;
  let o = 0;
  for (let j = 1; j <= GH; j++) {
    for (let i = 1; i <= GW; i++) {
      const id = IX(i, j);
      d[o] = 9 + 246 * (1 - Math.exp(-dye[0][id] * 1.15));
      d[o + 1] = 10 + 245 * (1 - Math.exp(-dye[1][id] * 1.15));
      d[o + 2] = 14 + 241 * (1 - Math.exp(-dye[2][id] * 1.15));
      d[o + 3] = 255;
      o += 4;
    }
  }
  simCtx.putImageData(img, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(simCanvas, 0, 0, W, H);
  if (pointer.inside) {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(pointer.x, pointer.y, 13 + Math.sin(pointer.a * 3) * 2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
    ctx.fillRect(pointer.x - 0.75, pointer.y - 6, 1.5, 12);
    ctx.fillRect(pointer.x - 6, pointer.y - 0.75, 12, 1.5);
  }
}

stage.addEventListener('pointermove', (e) => {
  const rect = stage.getBoundingClientRect();
  const px = e.clientX - rect.left;
  const py = e.clientY - rect.top;
  const gx = (px / rect.width) * (GW + 1);
  const gy = (py / rect.height) * (GH + 1);
  pointer.x = px;
  pointer.y = py;
  pointer.a = performance.now() / 1000;
  pointer.inside = true;
  if (pointer.lastGx !== undefined) {
    let vx = (gx - pointer.lastGx) * SPLAT_GAIN;
    let vy = (gy - pointer.lastGy) * SPLAT_GAIN;
    const mag = Math.hypot(vx, vy);
    if (mag > 60) {
      vx *= 60 / mag;
      vy *= 60 / mag;
    }
    if (pending.length < 40) pending.push({ gx, gy, vx, vy });
  }
  pointer.lastGx = gx;
  pointer.lastGy = gy;
});

stage.addEventListener('pointerleave', () => {
  pointer.inside = false;
  pointer.lastGx = undefined;
});

// Seed a couple of dye swirls and spin the solver forward so the first paint is alive.
function seed() {
  const cxs = [GW * 0.38, GW * 0.62, GW * 0.5];
  const cys = [GH * 0.42, GH * 0.6, GH * 0.3];
  for (let k = 0; k < 3; k++) {
    const col = PALETTE[k * 2];
    splatDye(cxs[k], cys[k], col[0] * 0.012, col[1] * 0.012, col[2] * 0.012, 5);
    for (let a = 0; a < 22; a++) {
      const ang = (a / 22) * Math.PI * 2;
      splatVel(cxs[k] + Math.cos(ang) * 6, cys[k] + Math.sin(ang) * 6, -Math.sin(ang) * 26, Math.cos(ang) * 26, 2.2);
    }
  }
}

let acc = 0;
let last = 0;
function frame(now) {
  const t = now / 1000;
  const dt = Math.min(0.05, last ? t - last : DT);
  last = t;
  applyPending(now);
  acc += dt;
  let steps = 0;
  while (acc >= DT && steps < 3) {
    velStep();
    dyeStep();
    acc -= DT;
    steps++;
  }
  render();
  requestAnimationFrame(frame);
}

window.addEventListener('resize', layout);
layout();
seed();
for (let i = 0; i < WARM_STEPS; i++) {
  velStep();
  dyeStep();
}
render();
requestAnimationFrame(frame);
