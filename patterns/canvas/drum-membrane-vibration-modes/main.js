/**
 * Drum membrane vibration modes. The displacement of a clamped circular membrane is
 * z(r, theta, t) = J_m(k_mn * r) * cos(m * theta) * cos(omega * t). Each mode is rasterised
 * into a small 240x240 offscreen buffer (scaled up on draw): amber where the surface is up,
 * teal where it is down, and ivory along the nodal lines where the spatial shape crosses
 * zero. Bessel values come from a per-radius lookup table rebuilt only when the mode
 * changes, so the frame loop is one flat pass over the buffer.
 */

// --- Tunables ---------------------------------------------------------------------------------
const HOLD = 4.4;          // seconds each mode stays on stage
const FADE = 0.9;          // seconds of amplitude fade between modes
const SIZE = 240;          // offscreen raster size (scaled up on draw)
const COLMAP_UP = [255, 172, 84];    // amber, positive displacement
const COLMAP_DOWN = [64, 208, 196];  // teal, negative displacement
const COLMAP_BASE = [16, 18, 22];    // dark rest colour
const NODAL = [214, 208, 190];       // ivory nodal lines
// ---------------------------------------------------------------------------------------------

const MODES = [
  { m: 0, kr: 2.4048, f: 1.35, hz: 98, label: 'Mode (0,1) · fundamental', nodes: 'no interior nodes' },
  { m: 1, kr: 3.8317, f: 2.15, hz: 156, label: 'Mode (1,1)', nodes: 'one nodal diameter' },
  { m: 2, kr: 5.1356, f: 2.88, hz: 209, label: 'Mode (2,1)', nodes: 'two diameters · one circle' },
];

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const off = document.createElement('canvas');
off.width = SIZE;
off.height = SIZE;
const offCtx = off.getContext('2d');
const img = offCtx.createImageData(SIZE, SIZE);
const data = img.data;

const jLUT = new Float32Array(256);
const cosLUT = new Float32Array(512);
const INV_R = 1 / (SIZE * 0.46);
const R2 = Math.pow(SIZE * 0.48, 2);

let W = 1;
let H = 1;
let cx = 0;
let cy = 0;
let R = 100;
let maxAmp = 1;
let builtMode = -1;

// Bessel J_m by power series; J_m(x) = sum_k (-1)^k (x/2)^(2k+m) / (k! (k+m)!)
function bessel(m, x) {
  if (x < 1e-6) return m === 0 ? 1 : 0;
  const half = x / 2;
  let term = Math.pow(half, m);
  let fact = 1;
  for (let i = 2; i <= m; i++) fact *= i;
  let sum = term / fact;
  for (let k = 1; k <= 16; k++) {
    term *= -(half * half) / (k * (k + m));
    sum += term;
  }
  return sum;
}

function buildLUT(mode) {
  let mx = 1e-4;
  for (let i = 0; i < 256; i++) {
    const v = bessel(mode.m, mode.kr * (i / 255));
    jLUT[i] = v;
    const a = v < 0 ? -v : v;
    if (a > mx) mx = a;
  }
  maxAmp = mx;
  for (let i = 0; i < 512; i++) {
    cosLUT[i] = Math.cos(mode.m * ((i / 512) * Math.PI * 2));
  }
  builtMode = MODES.indexOf(mode);
}

function smooth(a, b, x) {
  const u = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return u * u * (3 - 2 * u);
}

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  cx = W > 900 ? W * 0.63 : W * 0.5;
  cy = H * 0.5;
  R = Math.max(90, Math.min(H * 0.29, W * (W > 900 ? 0.21 : 0.36)));
}

function rasterise(shapeScale, timeFactor) {
  const half = SIZE / 2;
  let o = 0;
  for (let py = 0; py < SIZE; py++) {
    const dy = py + 0.5 - half;
    for (let px = 0; px < SIZE; px++) {
      const dx = px + 0.5 - half;
      const d2 = dx * dx + dy * dy;
      if (d2 > R2) {
        data[o + 3] = 0;
        o += 4;
        continue;
      }
      const r = Math.sqrt(d2) * INV_R;
      const s = jLUT[Math.min(255, (r * 255) | 0)] * cosLUT[((Math.atan2(dy, dx) + Math.PI) * 81.487) | 0];
      const sN = (s / maxAmp) * shapeScale;
      const a = sN < 0 ? -sN : sN;
      if (a < 0.07) {
        data[o] = NODAL[0];
        data[o + 1] = NODAL[1];
        data[o + 2] = NODAL[2];
      } else {
        const z = sN * timeFactor;
        const k = Math.pow(Math.min(1, a), 0.85);
        const shade = (0.14 + 0.86 * k) * (0.78 + 0.22 * (1 - r));
        const target = z >= 0 ? COLMAP_UP : COLMAP_DOWN;
        data[o] = COLMAP_BASE[0] + (target[0] - COLMAP_BASE[0]) * shade;
        data[o + 1] = COLMAP_BASE[1] + (target[1] - COLMAP_BASE[1]) * shade;
        data[o + 2] = COLMAP_BASE[2] + (target[2] - COLMAP_BASE[2]) * shade;
      }
      data[o + 3] = 255;
      o += 4;
    }
  }
  offCtx.putImageData(img, 0, 0);
}

function render(t) {
  const total = HOLD * MODES.length;
  // start the cycle two modes in, so the opening seconds show a nodal-diameter mode
  const tt = (t + HOLD * 2) % total;
  const index = Math.min(MODES.length - 1, Math.floor(tt / HOLD));
  const local = tt - index * HOLD;
  const mode = MODES[index];
  if (builtMode !== index) buildLUT(mode);
  const env = smooth(0, FADE, local) * smooth(HOLD, HOLD - FADE, local);
  const timeFactor = Math.cos(2 * Math.PI * mode.f * local) * env;

  rasterise(1, timeFactor);

  ctx.clearRect(0, 0, W, H);
  const scale = R / (SIZE * 0.46);
  const drawW = SIZE * scale;

  // shadow, membrane, rim, lugs
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.beginPath();
  ctx.ellipse(cx + 10, cy + 14, R * 1.04, R * 1.04, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.drawImage(off, cx - drawW / 2, cy - drawW / 2, drawW, drawW);
  ctx.beginPath();
  ctx.arc(cx, cy, R + 3, 0, Math.PI * 2);
  ctx.strokeStyle = '#444b53';
  ctx.lineWidth = 7;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, R + 7.5, 0, Math.PI * 2);
  ctx.strokeStyle = '#191c20';
  ctx.lineWidth = 3;
  ctx.stroke();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + 0.31;
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * (R + 16), cy + Math.sin(a) * (R + 16), 4, 0, Math.PI * 2);
    ctx.fillStyle = '#b98c4a';
    ctx.fill();
    ctx.strokeStyle = '#5e451f';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  // mode readout
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.font = '600 14px "Inter Var"';
  ctx.fillStyle = '#eef1ee';
  ctx.fillText(mode.label + ' — ' + mode.hz + ' Hz', cx, cy + R + 42);
  ctx.font = '500 11px "Inter Var"';
  ctx.fillStyle = '#8a95a0';
  ctx.fillText(mode.nodes, cx, cy + R + 62);
  for (let i = 0; i < MODES.length; i++) {
    ctx.beginPath();
    ctx.arc(cx + (i - 1) * 18, cy + R + 86, 4, 0, Math.PI * 2);
    ctx.fillStyle = i === index ? '#ffb35c' : 'rgba(238, 241, 238, 0.22)';
    ctx.fill();
  }
}

function frame(nowMs) {
  render(nowMs / 1000);
  requestAnimationFrame(frame);
}

buildLUT(MODES[0]);
layout();
Promise.race([
  Promise.all([document.fonts.load('600 14px "Inter Var"'), document.fonts.load('500 11px "Inter Var"')]),
  new Promise((resolve) => setTimeout(resolve, 900)),
]).then(() => {
  layout();
  requestAnimationFrame(frame);
});
