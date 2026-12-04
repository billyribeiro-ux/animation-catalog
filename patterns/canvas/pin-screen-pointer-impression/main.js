/**
 * Pin screen (pin-art impression board).
 *
 * A hex grid of a few thousand pins sits under the pointer. Each pin's extension is a
 * Gaussian of its distance to a smoothed pointer position, shaded and sized by depth with a
 * directional term from the local slope, so a soft 3D relief chases the cursor and settles
 * behind it. The pins are drawn from a pre-rendered sprite ladder (one sprite per shade), so
 * the frame loop is a flat pass of drawImage calls with no allocations. A faint standing
 * wave keeps the field alive when the pointer is still.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PITCH = 16; // px between pin columns
const BUMP_SIGMA = 95; // px, spread of the pointer bulge
const BUMP_HEIGHT = 1.0; // full extension under the pointer
const FOLLOW_RATE = 8.5; // how quickly the relief chases the pointer
const WAVE_AMP = 0.1; // idle wave height, share of full extension
const SHADES = 26; // sprite shades pre-rendered
const PIN_RADIUS = 4.3; // px of a resting pin
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const countOut = document.querySelector('[data-count]');
const pointerOut = document.querySelector('[data-pointer]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const TAU = Math.PI * 2;

let W = 1, H = 1;
let cols = 0, rows = 0, rowH = 13;
let tx = 0, ty = 0, px = 0, py = 0;
let pinCount = 0;
const sprites = [];
const INV_2SIG2 = 1 / (2 * BUMP_SIGMA * BUMP_SIGMA);

function mix(a, b, f) {
  return [
    Math.round(a[0] + (b[0] - a[0]) * f),
    Math.round(a[1] + (b[1] - a[1]) * f),
    Math.round(a[2] + (b[2] - a[2]) * f),
  ];
}
const rgb = (c) => 'rgb(' + c[0] + ',' + c[1] + ',' + c[2] + ')';

function buildSprites() {
  sprites.length = 0;
  const SR = PIN_RADIUS;
  const SPAD = 2.4;
  const size = (SR + SPAD) * 2;
  for (let s = 0; s < SHADES; s++) {
    const f = s / (SHADES - 1);
    const c = document.createElement('canvas');
    c.width = Math.ceil(size * DPR);
    c.height = Math.ceil(size * DPR);
    const g = c.getContext('2d');
    g.setTransform(DPR, 0, 0, DPR, 0, 0);
    const cx = SR + SPAD;
    const cy = SR + SPAD;
    const lo = mix([16, 18, 24], [212, 226, 242], f);
    const hi = mix([8, 9, 14], [148, 166, 190], f);
    const grad = g.createRadialGradient(cx - SR * 0.4, cy - SR * 0.45, SR * 0.12, cx, cy, SR * 1.05);
    grad.addColorStop(0, rgb(lo));
    grad.addColorStop(0.72, rgb(mix(lo, hi, 0.72)));
    grad.addColorStop(1, 'rgb(6, 7, 10)');
    g.fillStyle = grad;
    g.beginPath();
    g.arc(cx, cy, SR, 0, TAU);
    g.fill();
    sprites.push({ c, size });
  }
}

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  rowH = PITCH * 0.87;
  cols = Math.ceil(W / PITCH) + 2;
  rows = Math.ceil(H / rowH) + 1;
  pinCount = cols * rows;
  if (countOut) countOut.textContent = String(pinCount).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  if (tx === 0 && ty === 0) {
    tx = W * 0.68;
    ty = H * 0.3;
    px = tx;
    py = ty;
  }
}

window.addEventListener('pointermove', (ev) => {
  tx = ev.clientX;
  ty = ev.clientY;
});

function render(t, dt) {
  const k = 1 - Math.exp(-dt * FOLLOW_RATE);
  px += (tx - px) * k;
  py += (ty - py) * k;

  ctx.fillStyle = '#14161b';
  ctx.fillRect(0, 0, W, H);

  const base = sprites[0].size;
  const D0 = base / 2;
  const lastIdx = SHADES - 1;
  for (let row = 0; row < rows; row++) {
    const y = row * rowH + 5;
    const shift = (row & 1) * PITCH * 0.5;
    const waveRow = Math.cos(y * 0.0071 - t * 0.55) * WAVE_AMP * 0.5;
    for (let col = 0; col < cols; col++) {
      const x = col * PITCH + shift + 3;
      const dx = x - px;
      const dy = y - py;
      const d2 = dx * dx + dy * dy;
      const g = Math.exp(-d2 * INV_2SIG2);
      const hgt = BUMP_HEIGHT * g + waveRow + Math.sin(x * 0.0062 + t * 0.7) * WAVE_AMP * 0.5;
      const hb = hgt > 0 ? hgt : 0;
      // slope term: the left flank of the bulge catches the top-left light
      const slope = -dx * INV_2SIG2 * 2 * g * BUMP_SIGMA * 0.32;
      let lite = 0.13 + 0.72 * hb + slope;
      if (lite < 0) lite = 0;
      else if (lite > 1) lite = 1;
      const spr = sprites[Math.round(lite * lastIdx)];
      const sz = base * (0.75 + 0.55 * hb);
      ctx.drawImage(spr.c, x - sz / 2, y - sz / 2, sz, sz);
    }
  }
  void D0;
  if (pointerOut) {
    pointerOut.textContent =
      String(Math.round(px)).padStart(4, '0') + ', ' + String(Math.round(py)).padStart(4, '0');
  }
}

let last = -1;

function frame(nowMs) {
  const t = nowMs / 1000;
  if (last < 0) last = t;
  const dt = Math.min(0.05, Math.max(0.0005, t - last));
  last = t;
  render(t, dt);
  requestAnimationFrame(frame);
}

buildSprites();
layout();
render(0.001, 0.016);
requestAnimationFrame(frame);

window.addEventListener('resize', layout);
