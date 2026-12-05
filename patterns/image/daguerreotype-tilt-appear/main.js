/**
 * Daguerreotype tilt-appear. A polished silver plate is drawn on a canvas: a mirror
 * gradient with buffed arc marks and tarnish. The latent portrait lives in an offscreen
 * layer and is revealed only inside a narrow viewing band that sweeps across the plate
 * as the pointer tilts it; outside the band the plate keeps its mirror sheen. The tilt
 * also leans the whole case in 3D, so the stills read as mirror, half-emerged plate and
 * full daguerreotype.
 */

// --- Tunables ---------------------------------------------------------------------------------
const DAMPING = 5.5;    // how fast the tilt chases the pointer (per second)
const YAW = 13;         // degrees of rotateY at a full sideways tilt
const PITCH = 9;        // degrees of rotateX at a full vertical tilt
const BAND_HALF = 0.27; // half-width of the viewing band, as a share of plate width
const EMERGE_S = 1.6;   // seconds from pointer entry to the portrait fully surfaced
const SINK = 2.4;       // how fast the portrait sinks back once the pointer leaves (per second)
const SWEEP_S = 1.5;    // seconds the sheen sweep takes to cross the plate on entry
const GHOST = 0.07;     // faint latent image always sitting under the mirror
const MAX_TILT_DEG = 34; // what the readout calls a full tilt
// ---------------------------------------------------------------------------------------------

const wrap = document.querySelector('[data-wrap]');
const caseEl = document.querySelector('[data-case]');
const canvas = document.querySelector('[data-plate]');
const readout = document.querySelector('[data-readout]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smooth01 = (t) => {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
};

let W = 2;
let H = 2;
let portrait = null;
let arcs = null;
let tarnish = null;
let speckle = null;
let band = null;
let bandCtx = null;

// A period silhouette portrait, drawn by hand: sepia field, profile bust, rim light.
function buildPortrait() {
  portrait = document.createElement('canvas');
  portrait.width = W;
  portrait.height = H;
  const g = portrait.getContext('2d');
  const bg = g.createRadialGradient(W * 0.52, H * 0.36, W * 0.06, W * 0.52, H * 0.4, W * 0.85);
  bg.addColorStop(0, '#d9b888');
  bg.addColorStop(0.55, '#a8825a');
  bg.addColorStop(1, '#6d5233');
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);

  const bust = new Path2D();
  bust.moveTo(W * 0.6, H * 0.145);
  bust.bezierCurveTo(W * 0.515, H * 0.15, W * 0.445, H * 0.215, W * 0.428, H * 0.285);
  bust.bezierCurveTo(W * 0.422, H * 0.318, W * 0.427, H * 0.338, W * 0.414, H * 0.36);
  bust.bezierCurveTo(W * 0.398, H * 0.383, W * 0.38, H * 0.398, W * 0.378, H * 0.416);
  bust.bezierCurveTo(W * 0.383, H * 0.428, W * 0.396, H * 0.432, W * 0.399, H * 0.443);
  bust.bezierCurveTo(W * 0.394, H * 0.45, W * 0.388, H * 0.456, W * 0.392, H * 0.462);
  bust.bezierCurveTo(W * 0.385, H * 0.468, W * 0.386, H * 0.478, W * 0.396, H * 0.483);
  bust.bezierCurveTo(W * 0.404, H * 0.49, W * 0.407, H * 0.5, W * 0.416, H * 0.509);
  bust.bezierCurveTo(W * 0.432, H * 0.523, W * 0.452, H * 0.531, W * 0.474, H * 0.538);
  bust.bezierCurveTo(W * 0.505, H * 0.549, W * 0.53, H * 0.556, W * 0.546, H * 0.572);
  bust.bezierCurveTo(W * 0.56, H * 0.588, W * 0.562, H * 0.612, W * 0.552, H * 0.636);
  bust.bezierCurveTo(W * 0.54, H * 0.664, W * 0.512, H * 0.686, W * 0.47, H * 0.704);
  bust.bezierCurveTo(W * 0.4, H * 0.733, W * 0.33, H * 0.76, W * 0.282, H * 0.8);
  bust.lineTo(W * 0.24, H * 1.04);
  bust.lineTo(W * 0.87, H * 1.04);
  bust.bezierCurveTo(W * 0.845, H * 0.88, W * 0.812, H * 0.78, W * 0.76, H * 0.712);
  bust.bezierCurveTo(W * 0.724, H * 0.663, W * 0.7, H * 0.62, W * 0.688, H * 0.578);
  bust.bezierCurveTo(W * 0.68, H * 0.548, W * 0.69, H * 0.512, W * 0.7, H * 0.47);
  bust.bezierCurveTo(W * 0.714, H * 0.404, W * 0.712, H * 0.318, W * 0.682, H * 0.256);
  bust.bezierCurveTo(W * 0.662, H * 0.208, W * 0.634, H * 0.152, W * 0.6, H * 0.145);
  bust.closePath();

  g.save();
  g.shadowColor = 'rgba(255, 214, 160, 0.5)';
  g.shadowBlur = W * 0.02;
  g.fillStyle = '#2e2013';
  g.fill(bust);
  g.restore();
  g.save();
  g.clip(bust);
  const face = g.createRadialGradient(W * 0.44, H * 0.4, W * 0.02, W * 0.44, H * 0.42, W * 0.34);
  face.addColorStop(0, 'rgba(140, 100, 58, 0.5)');
  face.addColorStop(1, 'rgba(140, 100, 58, 0)');
  g.fillStyle = face;
  g.fillRect(0, 0, W, H);
  const collar = g.createLinearGradient(0, H * 0.7, 0, H);
  collar.addColorStop(0, 'rgba(96, 66, 38, 0.55)');
  collar.addColorStop(1, 'rgba(96, 66, 38, 0)');
  g.fillStyle = collar;
  g.beginPath();
  g.moveTo(W * 0.43, H * 0.72);
  g.lineTo(W * 0.63, H * 0.71);
  g.lineTo(W * 0.56, H);
  g.lineTo(W * 0.42, H);
  g.closePath();
  g.fill();
  g.restore();
  g.save();
  g.strokeStyle = 'rgba(255, 226, 176, 0.6)';
  g.lineWidth = Math.max(1.2, W * 0.004);
  g.beginPath();
  g.moveTo(W * 0.6, H * 0.145);
  g.bezierCurveTo(W * 0.515, H * 0.15, W * 0.445, H * 0.215, W * 0.428, H * 0.285);
  g.bezierCurveTo(W * 0.422, H * 0.318, W * 0.427, H * 0.338, W * 0.414, H * 0.36);
  g.bezierCurveTo(W * 0.398, H * 0.383, W * 0.38, H * 0.398, W * 0.378, H * 0.416);
  g.bezierCurveTo(W * 0.383, H * 0.428, W * 0.396, H * 0.432, W * 0.399, H * 0.443);
  g.stroke();
  g.restore();

  const vig = g.createRadialGradient(W * 0.5, H * 0.45, W * 0.3, W * 0.5, H * 0.5, W * 0.78);
  vig.addColorStop(0, 'rgba(38, 24, 12, 0)');
  vig.addColorStop(1, 'rgba(38, 24, 12, 0.6)');
  g.fillStyle = vig;
  g.fillRect(0, 0, W, H);
}

// Buffed arc marks: the swirls left by polishing the silver.
function buildArcs() {
  arcs = document.createElement('canvas');
  arcs.width = W;
  arcs.height = H;
  const g = arcs.getContext('2d');
  let seed = 9;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let i = 0; i < 26; i++) {
    const cx = W * (0.3 + rnd() * 0.4);
    const cy = H * (0.3 + rnd() * 0.4);
    const r = W * (0.14 + rnd() * 0.62);
    const a0 = rnd() * Math.PI * 2;
    const a1 = a0 + 0.7 + rnd() * 2.6;
    g.beginPath();
    g.arc(cx, cy, r, a0, a1);
    g.strokeStyle = rnd() > 0.4 ? `rgba(255,255,255,${0.04 + rnd() * 0.07})` : `rgba(24,24,30,${0.05 + rnd() * 0.07})`;
    g.lineWidth = 0.8 + rnd() * 1.6;
    g.stroke();
  }
}

// Tarnish at the edges plus a static speckle grain for the whole plate.
function buildSurfaces() {
  tarnish = document.createElement('canvas');
  tarnish.width = W;
  tarnish.height = H;
  let g = tarnish.getContext('2d');
  let grad = g.createRadialGradient(W / 2, H / 2, W * 0.36, W / 2, H / 2, W * 0.78);
  grad.addColorStop(0, 'rgba(40, 34, 24, 0)');
  grad.addColorStop(0.75, 'rgba(40, 34, 24, 0.28)');
  grad.addColorStop(1, 'rgba(30, 24, 16, 0.62)');
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);
  let s = 4;
  const rnd = () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  for (let i = 0; i < 16; i++) {
    const x = rnd() * W;
    const y = rnd() * H;
    const r = 1 + rnd() * (W * 0.02);
    const spot = g.createRadialGradient(x, y, 0, x, y, r);
    spot.addColorStop(0, `rgba(52, 42, 30, ${0.1 + rnd() * 0.16})`);
    spot.addColorStop(1, 'rgba(52, 42, 30, 0)');
    g.fillStyle = spot;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }

  speckle = document.createElement('canvas');
  speckle.width = W;
  speckle.height = H;
  g = speckle.getContext('2d');
  for (let i = 0; i < 420; i++) {
    g.fillStyle = rnd() > 0.5 ? `rgba(255,255,255,${0.03 + rnd() * 0.09})` : `rgba(10,10,14,${0.03 + rnd() * 0.09})`;
    g.fillRect(rnd() * W, rnd() * H, 1, 1);
  }
}

function buildAll() {
  const box = canvas.getBoundingClientRect();
  W = Math.max(2, Math.round(box.width * DPR));
  H = Math.max(2, Math.round(box.height * DPR));
  canvas.width = W;
  canvas.height = H;
  band = document.createElement('canvas');
  band.width = W;
  band.height = H;
  bandCtx = band.getContext('2d');
  buildPortrait();
  buildArcs();
  buildSurfaces();
}

// --- Tilt state -------------------------------------------------------------------------------
const target = { x: 0, y: 0 };
const cur = { x: 0, y: 0, vis: 0 };
let hover = false;
let enterT = 0;
let lastKey = '';

function draw() {
  const tx = cur.x;
  const ty = cur.y;
  const vis = cur.vis;
  // The band sweeps in from the left on entry, then settles around the tilt.
  const sweep = smooth01(clamp((performance.now() - enterT) / (SWEEP_S * 1000), 0, 1));
  const bandC = -0.16 + 0.66 * sweep + tx * 0.26;
  const half = BAND_HALF;

  // The silver mirror.
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#31353b');
  g.addColorStop(0.18, '#8d949c');
  g.addColorStop(0.34, '#cbd0d6');
  g.addColorStop(0.44, '#98a0a8');
  g.addColorStop(0.58, '#585d64');
  g.addColorStop(0.82, '#383c42');
  g.addColorStop(1, '#22252a');
  ctx.globalAlpha = 1;
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // Latent ghost + the surfaced band.
  ctx.globalAlpha = GHOST;
  ctx.drawImage(portrait, 0, 0);
  const b = bandCtx;
  b.clearRect(0, 0, W, H);
  b.globalCompositeOperation = 'source-over';
  b.globalAlpha = 1;
  b.drawImage(portrait, 0, 0);
  b.globalCompositeOperation = 'destination-in';
  const m = b.createLinearGradient((bandC - half - 0.06) * W, 0, (bandC + half + 0.06) * W, 0);
  m.addColorStop(0, 'rgba(0,0,0,0)');
  m.addColorStop(0.2, 'rgba(0,0,0,1)');
  m.addColorStop(0.8, 'rgba(0,0,0,1)');
  m.addColorStop(1, 'rgba(0,0,0,0)');
  b.fillStyle = m;
  b.fillRect(0, 0, W, H);
  b.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = vis;
  ctx.drawImage(band, 0, 0);
  ctx.globalAlpha = 1;

  // Sheen: a broad reflection that swings with the sweep, plus bright ridges at the
  // band's edges where the silver scatters the light.
  const sx = (bandC - 0.14 * tx) * W;
  const sheen = ctx.createLinearGradient(sx - W * 0.34, 0, sx + W * 0.34, H);
  sheen.addColorStop(0, 'rgba(255,255,255,0)');
  sheen.addColorStop(0.5, 'rgba(255,252,244,0.13)');
  sheen.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, W, H);
  for (const edge of [bandC - half, bandC + half]) {
    const ex = edge * W;
    const ridge = ctx.createLinearGradient(ex - W * 0.045, 0, ex + W * 0.045, 0);
    ridge.addColorStop(0, 'rgba(255,255,255,0)');
    ridge.addColorStop(0.5, `rgba(255,250,238,${0.08 + vis * 0.14})`);
    ridge.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = ridge;
    ctx.fillRect(ex - W * 0.045, 0, W * 0.09, H);
  }

  // Buffed arcs, tarnish, speckle.
  ctx.globalAlpha = 0.95;
  ctx.drawImage(arcs, 0, 0);
  ctx.globalAlpha = 1;
  ctx.drawImage(tarnish, 0, 0);
  ctx.drawImage(speckle, 0, 0);

  // Lean the case with the tilt.
  caseEl.style.transform = `rotateY(${(tx * YAW).toFixed(2)}deg) rotateX(${(-ty * PITCH).toFixed(2)}deg)`;

  const key = `${(Math.min(1, Math.hypot(tx, ty)) * MAX_TILT_DEG).toFixed(1)}|${(vis * 100) | 0}`;
  if (key !== lastKey) {
    lastKey = key;
    readout.textContent = `tilt ${(Math.min(1, Math.hypot(tx, ty)) * MAX_TILT_DEG).toFixed(1)}° · band ${(vis * 100) | 0}%`;
  }
}

window.addEventListener('pointermove', (e) => {
  const box = wrap.getBoundingClientRect();
  const inside =
    e.clientX >= box.left && e.clientX <= box.right && e.clientY >= box.top && e.clientY <= box.bottom;
  if (inside && !hover) {
    hover = true;
    enterT = performance.now();
  }
  if (!inside && hover) {
    hover = false;
  }
  target.x = clamp((e.clientX - (box.left + box.width / 2)) / (box.width * 0.55), -1, 1);
  target.y = clamp((e.clientY - (box.top + box.height / 2)) / (box.height * 0.55), -1, 1);
});
document.addEventListener('pointerleave', () => {
  hover = false;
  target.x = 0;
  target.y = 0;
});

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const k = 1 - Math.exp(-DAMPING * dt);
  const dx = target.x - cur.x;
  const dy = target.y - cur.y;
  // Emergence is a timed linear ramp from pointer entry; sinking is exponential.
  const wantVis = hover ? clamp((now - enterT) / (EMERGE_S * 1000), 0, 1) : 0;
  cur.vis += (wantVis - cur.vis) * (hover ? 1 : 1 - Math.exp(-SINK * dt));
  const sweep = smooth01(clamp((now - enterT) / (SWEEP_S * 1000), 0, 1));
  const moving =
    Math.abs(dx) > 0.0004 ||
    Math.abs(dy) > 0.0004 ||
    Math.abs(cur.vis - wantVis) > 0.002 ||
    (hover && sweep < 1);
  if (moving) {
    cur.x += dx * k;
    cur.y += dy * k;
    draw();
  }
  requestAnimationFrame(frame);
}

buildAll();
draw();
requestAnimationFrame(frame);

let resizeTimer = 0;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    buildAll();
    draw();
  }, 120);
});
