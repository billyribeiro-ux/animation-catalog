/**
 * Dice tumble on a craps felt. Each throw is recorded offline: a planar bounce simulation
 * (height restitution, wall bounces, ground friction) plus an orientation track whose spin
 * decays into the exact resting face, so the settled pips are always true. Frames are
 * snapshots played back as a pure function of the clock, and the cubes are drawn as real
 * rotated 3D boxes with painter-sorted faces and laid-out pips.
 */

// --- Tunables ---------------------------------------------------------------------------------
const THROW_T = 2.7; // seconds of recorded tumble per throw
const HOLD_T = 1.4; // seconds the result sits on the felt
const FADE_T = 0.45; // seconds of fade before the next throw
const RESULTS = [7, 10, 4, 9, 11, 6, 8, 3]; // totals the throws cycle through
const SIM_DT = 1 / 90, SNAP_EVERY = 2; // snapshots at 45 Hz
// ---------------------------------------------------------------------------------------------

const LOOP = THROW_T + HOLD_T + FADE_T;
const COS_T = Math.cos(0.42), SIN_T = Math.sin(0.42); // the fixed viewing tilt
const M = new Float64Array(9);
const visF = [0, 0, 0, 0, 0, 0], visD = [0, 0, 0, 0, 0, 0], visV = [0, 0, 0, 0, 0, 0];

const FACES = [
  [0, 0, 1, 1, 0, 0, 0, 1, 0, 1],
  [0, 0, -1, 1, 0, 0, 0, 1, 0, 6],
  [0, 1, 0, 1, 0, 0, 0, 0, 1, 2],
  [0, -1, 0, 1, 0, 0, 0, 0, 1, 5],
  [1, 0, 0, 0, 1, 0, 0, 0, 1, 3],
  [-1, 0, 0, 0, 1, 0, 0, 0, 1, 4],
];
const PIPS = {
  1: [[0, 0]],
  2: [[-1, -1], [1, 1]],
  3: [[-1, -1], [0, 0], [1, 1]],
  4: [[-1, -1], [1, -1], [-1, 1], [1, 1]],
  5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]],
  6: [[-1, -1], [-1, 0], [-1, 1], [1, -1], [1, 0], [1, 1]],
};
const SHADES = ['#f7f0e2', '#e9dfc9', '#d6caae', '#c0b190', '#a5946f'];
const TARGETS = {
  1: [0, 0, 0],
  6: [Math.PI, 0, 0],
  2: [Math.PI / 2, 0, 0],
  5: [-Math.PI / 2, 0, 0],
  3: [0, -Math.PI / 2, 0],
  4: [0, Math.PI / 2, 0],
};

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const totalEl = document.querySelector('[data-total]');
const subEl = document.querySelector('[data-sub]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1, H = 1, HALF = 34, statics = null;
const THROWS = [];
let lastLoop = -1;

function rng(seed) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

function split(total) {
  const a = Math.min(6, total - 1);
  const b = total - a > 6 ? total - 6 : total - a;
  return [a, total - a > 6 ? 6 : b];
}

function simDie(sideSign, value, seed) {
  const rnd = rng(seed);
  const steps = Math.round(THROW_T / SIM_DT);
  const xLo = sideSign > 0 ? W * 0.1 : W * 0.48;
  const xHi = sideSign > 0 ? W * 0.52 : W * 0.9;
  let x = sideSign > 0 ? -90 : W + 90;
  let yd = sideSign > 0 ? 0.12 : 0.22;
  let vx = sideSign > 0 ? W * 0.42 : -W * 0.36;
  let vyd = sideSign > 0 ? 0.5 : 0.38;
  let h = sideSign > 0 ? 110 : 140;
  let vh = sideSign > 0 ? 190 : 210;
  const tgt = [TARGETS[value][0], TARGETS[value][1], TARGETS[value][2] + (rnd() - 0.5) * 0.35];
  const sg1 = rnd() > 0.5 ? 1 : -1, sg2 = rnd() > 0.5 ? 1 : -1;
  const spinX = (5 + rnd() * 3) * Math.PI * sg1;
  const spinY = (4 + rnd() * 3) * Math.PI * sg2;
  const spinZ = (2 + rnd() * 2) * Math.PI * (sg1 * sg2 > 0 ? 1 : -1);
  const snaps = [];
  for (let s = 0; s < steps; s++) {
    const time = s * SIM_DT;
    x += vx * SIM_DT;
    yd += vyd * SIM_DT;
    if (h > 0 || vh > 0) {
      h += vh * SIM_DT;
      vh -= 2000 * SIM_DT;
      if (h <= 0) {
        h = 0;
        vh = -vh * 0.5;
        if (vh < 70) vh = 0;
      }
    }
    const ground = h === 0 && vh === 0;
    vx *= 1 - (ground ? 1.4 : 0.12) * SIM_DT;
    vyd *= 1 - (ground ? 1.8 : 0.2) * SIM_DT;
    if (x < xLo && vx < 0) { x = xLo; vx = -vx * 0.55; }
    if (x > xHi && vx > 0) { x = xHi; vx = -vx * 0.55; }
    if (yd < 0.08 && vyd < 0) { yd = 0.08; vyd = -vyd * 0.55; }
    if (yd > 0.92 && vyd > 0) { yd = 0.92; vyd = -vyd * 0.55; }
    if (ground && Math.abs(vx) < 25 && Math.abs(vyd) < 0.25) { vx = 0; vyd = 0; }
    const p = Math.min(1, time / (THROW_T * 0.85));
    const q = Math.pow(1 - p, 1.5);
    if (s % SNAP_EVERY === 0) {
      snaps.push(new Float32Array([
        x, yd, h,
        tgt[0] + spinX * q,
        tgt[1] + spinY * q,
        tgt[2] + spinZ * q,
      ]));
    }
  }
  return snaps;
}

function buildThrows() {
  THROWS.length = 0;
  for (let i = 0; i < RESULTS.length; i++) {
    const pair = split(RESULTS[i]);
    THROWS.push([simDie(1, pair[0], 41 + i * 17), simDie(-1, pair[1], 97 + i * 23)]);
  }
}

function rotMat(rx, ry, rz) {
  const cx = Math.cos(rx), sx = Math.sin(rx);
  const cy = Math.cos(ry), sy = Math.sin(ry);
  const cz = Math.cos(rz), sz = Math.sin(rz);
  M[0] = cz * cy; M[1] = cz * sy * sx - sz * cx; M[2] = cz * sy * cx + sz * sx;
  M[3] = sz * cy; M[4] = sz * sy * sx + cz * cx; M[5] = sz * sy * cx - cz * sx;
  M[6] = -sy; M[7] = cy * sx; M[8] = cy * cx;
}

// world point (on the unit cube) to screen, through the die's rotation and the viewing tilt
function proj(wx, wy, wz, cx0, cy0, half) {
  const x = M[0] * wx + M[1] * wy + M[2] * wz;
  const y = M[3] * wx + M[4] * wy + M[5] * wz;
  const z = M[6] * wx + M[7] * wy + M[8] * wz;
  return [cx0 + x * half, cy0 - (y * COS_T + z * SIN_T) * half, -y * SIN_T + z * COS_T];
}

function drawDie(sx, syFelt, hh, half, rx, ry, rz) {
  rotMat(rx, ry, rz);
  const fx = sx, fy = syFelt - hh - half * 0.55;
  ctx.fillStyle = 'rgba(3,9,6,' + Math.max(0.06, 0.42 - hh * 0.0016).toFixed(3) + ')';
  ctx.beginPath();
  ctx.ellipse(sx, syFelt, half * 1.15, half * 0.5, 0, 0, Math.PI * 2);
  ctx.fill();
  let visN = 0;
  for (let f = 0; f < 6; f++) {
    const F = FACES[f];
    const wx = M[0] * F[0] + M[1] * F[1] + M[2] * F[2];
    const wy = M[3] * F[0] + M[4] * F[1] + M[5] * F[2];
    const wz = M[6] * F[0] + M[7] * F[1] + M[8] * F[2];
    const vz = -wy * SIN_T + wz * COS_T;
    if (vz > 0.08) {
      visF[visN] = f;
      visD[visN] = vz;
      visV[visN] = wy * COS_T + wz * SIN_T;
      visN++;
    }
  }
  for (let i = 1; i < visN; i++) {
    const f = visF[i], d = visD[i], v = visV[i];
    let j = i - 1;
    while (j >= 0 && visD[j] > d) {
      visF[j + 1] = visF[j];
      visD[j + 1] = visD[j];
      visV[j + 1] = visV[j];
      j--;
    }
    visF[j + 1] = f;
    visD[j + 1] = d;
    visV[j + 1] = v;
  }
  for (let i = 0; i < visN; i++) {
    const F = FACES[visF[i]];
    const l = Math.max(0, Math.min(1, visV[i] * 0.35 + visD[i] * 0.75 + 0.1));
    ctx.fillStyle = SHADES[Math.min(4, ((1 - l) * 4.99) | 0)];
    ctx.strokeStyle = 'rgba(70,55,30,0.5)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let k = 0; k < 4; k++) {
      const a = k === 0 || k === 3 ? -1 : 1;
      const b = k < 2 ? -1 : 1;
      const pt = proj(F[0] + F[3] * a + F[6] * b, F[1] + F[4] * a + F[7] * b, F[2] + F[5] * a + F[8] * b, fx, fy, half);
      if (k === 0) ctx.moveTo(pt[0], pt[1]);
      else ctx.lineTo(pt[0], pt[1]);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // pips laid out on the face's own plane
    const pips = PIPS[F[9]];
    ctx.fillStyle = '#a5271d';
    const pr = half * (F[9] === 1 ? 0.17 : 0.12);
    for (let k = 0; k < pips.length; k++) {
      const pu = pips[k][0] * 0.62, pv = pips[k][1] * 0.62;
      const pt = proj(F[0] + F[3] * pu + F[6] * pv, F[1] + F[4] * pu + F[7] * pv, F[2] + F[5] * pu + F[8] * pv, fx, fy, half);
      ctx.beginPath();
      ctx.arc(pt[0], pt[1], pr, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function paintStatics() {
  statics = document.createElement('canvas');
  statics.width = canvas.width;
  statics.height = canvas.height;
  const c = statics.getContext('2d');
  c.setTransform(DPR, 0, 0, DPR, 0, 0);
  const bg = c.createRadialGradient(W * 0.5, H * 0.45, H * 0.2, W * 0.5, H * 0.5, H);
  bg.addColorStop(0, '#194033');
  bg.addColorStop(1, '#0a1d15');
  c.fillStyle = bg;
  c.fillRect(0, 0, W, H);
  // wooden rail
  c.strokeStyle = '#54371f';
  c.lineWidth = 16;
  c.beginPath();
  c.ellipse(W * 0.5, H * 0.52, W * 0.455, H * 0.43, 0, 0, Math.PI * 2);
  c.stroke();
  c.strokeStyle = 'rgba(232,197,106,0.25)';
  c.lineWidth = 2;
  c.beginPath();
  c.ellipse(W * 0.5, H * 0.52, W * 0.44, H * 0.415, 0, 0, Math.PI * 2);
  c.stroke();
  // layout markings
  c.strokeStyle = 'rgba(236,231,212,0.4)';
  c.fillStyle = 'rgba(236,231,212,0.5)';
  c.font = '600 13px "Inter Var", Inter, sans-serif';
  c.textAlign = 'center';
  c.lineWidth = 1.5;
  c.beginPath();
  c.moveTo(W * 0.14, H * 0.2);
  c.lineTo(W * 0.86, H * 0.2);
  c.stroke();
  c.fillText('F I E L D   ·   2  3  4  9  1 0  1 1  1 2', W * 0.5, H * 0.175);
  c.beginPath();
  c.moveTo(W * 0.14, H * 0.5);
  c.lineTo(W * 0.86, H * 0.5);
  c.stroke();
  c.fillText('4      5      S I X      8      N I N E      1 0', W * 0.5, H * 0.475);
  c.beginPath();
  c.moveTo(W * 0.14, H * 0.8);
  c.lineTo(W * 0.86, H * 0.8);
  c.stroke();
  c.fillText('P A S S   L I N E', W * 0.5, H * 0.835);
}

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  HALF = Math.max(26, Math.min(42, H * 0.055));
  buildThrows();
  paintStatics();
}

function render(nowSec) {
  const t = nowSec % LOOP;
  const loopNo = Math.floor(nowSec / LOOP);
  const th = THROWS[loopNo % THROWS.length];

  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(statics, 0, 0, W, H);

  for (let d = 0; d < 2; d++) {
    const snaps = th[d];
    const fi = Math.min(snaps.length - 1.001, t * 45);
    const i0 = fi | 0, fr = fi - i0;
    const A = snaps[i0], B = snaps[i0 + 1];
    const x = A[0] + (B[0] - A[0]) * fr;
    const yd = A[1] + (B[1] - A[1]) * fr;
    const h = A[2] + (B[2] - A[2]) * fr;
    drawDie(
      x,
      H * (0.32 + 0.42 * yd),
      h,
      HALF,
      A[3] + (B[3] - A[3]) * fr,
      A[4] + (B[4] - A[4]) * fr,
      A[5] + (B[5] - A[5]) * fr
    );
  }

  const fade = Math.max(0, Math.min(1, (t - (LOOP - FADE_T)) / FADE_T));
  if (fade > 0) {
    ctx.fillStyle = 'rgba(6,16,12,' + fade.toFixed(3) + ')';
    ctx.fillRect(0, 0, W, H);
  }

  if (loopNo !== lastLoop) {
    const total = RESULTS[loopNo % RESULTS.length];
    const pair = split(total);
    let label;
    if (total === 7) label = 'NATURAL';
    else if (total === 11) label = 'YO ELEVEN';
    else label = 'POINT ' + total;
    totalEl.textContent = String(total);
    subEl.textContent = label + ' · ' + pair[0] + ' & ' + pair[1];
    lastLoop = loopNo;
  }
}

layout();
render(0);
document.fonts.load('600 13px "Inter Var"').then(() => paintStatics());
function frame(ms) {
  render(ms / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
window.addEventListener('resize', layout);
