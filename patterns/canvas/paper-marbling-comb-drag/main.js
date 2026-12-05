/**
 * Paper marbling under a dragged rake.
 *
 * The tray holds horizontal pigment bands, each a polyline of points. A pointer drag moves a
 * rack of tines across the tray; every point within a tine's influence is displaced by the
 * drag amount with a (1 - (d/r)^2)^2 falloff and pulled slightly toward the tine line, which
 * is the classic marbling comb distortion — chevrons along the path, gathers at each tine.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PALETTE = [
  '#22355b',
  '#b3482c',
  '#dfae48',
  '#55704e',
  '#efe4ca',
  '#6b4989',
  '#2e6a66',
  '#99384e',
];
const POINT_STEP = 7; // px between points along a band
const TINE_COUNT = 7; // tines on the rake
const TINE_R = 54; // influence radius of one tine, px
const CURL_PULL = 0.16; // how strongly bands gather at the tine line
const INITIAL_WAVE = 11; // px of resting undulation in fresh bands
const BAND_OVERLAP = 1.12; // band stroke width / band pitch, hides joints
// ---------------------------------------------------------------------------------------------

const tray = document.querySelector('[data-tray]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const hint = document.querySelector('[data-hint]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1;
let H = 1;
let bandH = 1;
let count = 0;
let paper = null;
const bands = [];
const pointer = { x: -999, y: -999, in: false, drag: false, lastX: 0, dir: -1 };
let rakeAlpha = 0;

function mulberry(seed) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makePaper() {
  paper = document.createElement('canvas');
  paper.width = Math.max(2, Math.round(W));
  paper.height = Math.max(2, Math.round(H));
  const g = paper.getContext('2d');
  g.fillStyle = '#f2e9d4';
  g.fillRect(0, 0, W, H);
  const rng = mulberry(11);
  for (let k = 0; k < 7; k++) {
    const bx = rng() * W;
    const by = rng() * H;
    const br = 120 + rng() * 260;
    const grad = g.createRadialGradient(bx, by, 0, bx, by, br);
    grad.addColorStop(0, 'rgba(214, 194, 150, 0.14)');
    grad.addColorStop(1, 'rgba(214, 194, 150, 0)');
    g.fillStyle = grad;
    g.fillRect(bx - br, by - br, br * 2, br * 2);
  }
  g.fillStyle = 'rgba(120, 90, 50, 0.16)';
  for (let k = 0; k < 900; k++) {
    g.globalAlpha = 0.04 + rng() * 0.1;
    g.beginPath();
    g.arc(rng() * W, rng() * H, 0.4 + rng() * 1.1, 0, Math.PI * 2);
    g.fill();
  }
  g.globalAlpha = 1;
}

function layout() {
  W = Math.max(1, tray.clientWidth);
  H = Math.max(1, tray.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  bandH = H / PALETTE.length;
  count = Math.ceil((W * 1.7) / POINT_STEP) + 1;
  bands.length = 0;
  for (let b = 0; b < PALETTE.length; b++) {
    const pts = new Float32Array(count * 2);
    const y0 = bandH * (b + 0.5);
    for (let m = 0; m < count; m++) {
      const x = m * POINT_STEP - W * 0.1;
      pts[m * 2] = x;
      pts[m * 2 + 1] = y0 + Math.sin(x * 0.006 + b * 1.4) * INITIAL_WAVE;
    }
    bands.push({ color: PALETTE[b], pts });
  }
  makePaper();
}

const tineY = (k) => (H * (k + 0.5)) / TINE_COUNT;

function comb(x0, x1) {
  const dx = x1 - x0;
  if (!dx) return;
  const speed = Math.min(1, Math.abs(dx) / 9);
  for (let k = 0; k < TINE_COUNT; k++) {
    const ty = tineY(k);
    for (let b = 0; b < bands.length; b++) {
      const pts = bands[b].pts;
      for (let m = 0; m < count; m++) {
        const py = pts[m * 2 + 1];
        const dy = py - ty;
        const ady = Math.abs(dy);
        if (ady >= TINE_R) continue;
        const q = 1 - ((dy / TINE_R) ** 2);
        const f = q * q;
        pts[m * 2] += dx * f;
        pts[m * 2 + 1] -= dy * CURL_PULL * f * speed;
        const px = pts[m * 2];
        if (px < -50) pts[m * 2] = -50;
        if (px > W + 50) pts[m * 2] = W + 50;
        if (py < 4) pts[m * 2 + 1] = 4;
        if (py > H - 4) pts[m * 2 + 1] = H - 4;
      }
    }
  }
}

function drawRake(dt) {
  const target = pointer.in || pointer.drag ? 1 : 0;
  rakeAlpha += (target - rakeAlpha) * Math.min(1, dt * 7);
  if (rakeAlpha < 0.02) return;
  const barX = pointer.x - 20;
  ctx.save();
  ctx.globalAlpha = rakeAlpha;
  ctx.fillStyle = '#4a3526';
  ctx.beginPath();
  ctx.roundRect(barX - 16, -14, 18, H + 28, 6);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 220, 160, 0.18)';
  ctx.fillRect(barX - 13, -14, 3, H + 28);
  ctx.strokeStyle = '#b9c2c9';
  ctx.lineWidth = 3;
  for (let k = 0; k < TINE_COUNT; k++) {
    const ty = tineY(k);
    ctx.beginPath();
    ctx.moveTo(barX + 2, ty);
    ctx.lineTo(barX - 24, ty);
    ctx.stroke();
    ctx.fillStyle = '#d7dde2';
    ctx.beginPath();
    ctx.moveTo(barX - 24, ty - 3.4);
    ctx.lineTo(barX - 33, ty);
    ctx.lineTo(barX - 24, ty + 3.4);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function render(dt) {
  ctx.drawImage(paper, 0, 0, W, H);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'butt';
  for (let b = 0; b < bands.length; b++) {
    const pts = bands[b].pts;
    ctx.beginPath();
    ctx.moveTo(pts[0], pts[1]);
    for (let m = 1; m < count; m++) ctx.lineTo(pts[m * 2], pts[m * 2 + 1]);
    ctx.strokeStyle = bands[b].color;
    ctx.lineWidth = bandH * BAND_OVERLAP;
    ctx.stroke();
  }
  drawRake(dt);
}

tray.addEventListener('pointerdown', (e) => {
  tray.setPointerCapture(e.pointerId);
  const rect = tray.getBoundingClientRect();
  pointer.drag = true;
  pointer.in = true;
  pointer.x = e.clientX - rect.left;
  pointer.y = e.clientY - rect.top;
  pointer.lastX = pointer.x;
  hint.classList.add('gone');
});

tray.addEventListener('pointermove', (e) => {
  const rect = tray.getBoundingClientRect();
  const x = e.clientX - rect.left;
  pointer.x = x;
  pointer.y = e.clientY - rect.top;
  pointer.in = true;
  if (pointer.drag) {
    const dx = x - pointer.lastX;
    if (Math.abs(dx) > 0.4) {
      comb(pointer.lastX, x);
      pointer.lastX = x;
      pointer.dir = Math.sign(dx) || pointer.dir;
    }
  }
});

const release = () => {
  pointer.drag = false;
  pointer.in = false;
};
tray.addEventListener('pointerup', release);
tray.addEventListener('pointercancel', release);
tray.addEventListener('pointerleave', () => {
  pointer.in = false;
});

let last = 0;
function frame(now) {
  const t = now / 1000;
  const dt = Math.min(0.05, last ? t - last : 0.016);
  last = t;
  render(dt);
  requestAnimationFrame(frame);
}

window.addEventListener('resize', layout);
layout();
render(0.016);
requestAnimationFrame(frame);
