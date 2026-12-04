/**
 * Hypotrochoid spirograph. The pen position is
 *   x = (R-r)cos(t) + d*cos(((R-r)/r)t)      y = (R-r)sin(t) - d*sin(((R-r)/r)t)
 * where a ring of radius r rolls inside a fixed ring of radius R and d is the pen offset.
 * Each curve closes after t = 2*pi*r/gcd(R-r, r). Curves are traced progressively in bright
 * brass over a canvas that only ever fades slowly, so laces accumulate into a plate of
 * ghosted geometry that is never cleared.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CURVES = [ // [R, r, d as a multiple of r] — one entry per plate
  [13, 7, 1.12],
  [11, 4, 0.9],
  [9, 5, 1.3],
  [15, 8, 1.02],
  [12, 5, 0.78],
  [10, 3, 1.22],
];
const CURVE_SECONDS = 8.5; // seconds to trace one hypotrochoid
const DWELL_SECONDS = 0.8; // pen rests this long before the next plate
const GHOST_TAU = 16; // seconds for the lace to fade to 1/e
const NPTS = 1300; // samples per curve
const VIEW = 0.4; // curve radius as a share of the min dimension
const SPRITE_PX = 30; // pen glow sprite size in px
const INKS = [
  ['rgba(255, 216, 148, 0.85)', 'rgba(212, 165, 90, 0.55)'],
  ['rgba(255, 198, 190, 0.85)', 'rgba(204, 134, 118, 0.5)'],
  ['rgba(216, 234, 184, 0.85)', 'rgba(160, 184, 124, 0.5)'],
];
const BG_RGB = '13, 11, 9';
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const ratioReadout = document.querySelector('[data-ratio]');
const dReadout = document.querySelector('[data-d]');
const passReadout = document.querySelector('[data-pass]');

const TURN = Math.PI * 2;
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const gcd = (a, b) => (b ? gcd(b, a % b) : a);

const pts = new Float32Array((NPTS + 1) * 2);
let curveIndex = 0;
let plate = 1;
let traceIdx = 0;
let mode = 'trace';
let dwell = 0;
let penX = 0;
let penY = 0;

let width = 2;
let height = 2;
let cx = 1;
let cy = 1;
let scale = 100;

// Pen glow sprite: one radial gradient rendered once, blitted per frame.
const sprite = document.createElement('canvas');
sprite.width = 64;
sprite.height = 64;
{
  const sctx = sprite.getContext('2d');
  const grad = sctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255, 226, 170, 0.75)');
  grad.addColorStop(0.35, 'rgba(255, 200, 120, 0.2)');
  grad.addColorStop(1, 'rgba(255, 200, 120, 0)');
  sctx.fillStyle = grad;
  sctx.fillRect(0, 0, 64, 64);
}

function buildCurve() {
  const [R, r, dm] = CURVES[curveIndex];
  const g = gcd(R - r, r);
  const d = dm * r;
  const end = (r / g) * TURN;
  let maxR = 0;
  for (let i = 0; i <= NPTS; i++) {
    const t = (i / NPTS) * end;
    const base = R - r;
    const x = base * Math.cos(t) + d * Math.cos((base / r) * t);
    const y = base * Math.sin(t) - d * Math.sin((base / r) * t);
    pts[i * 2] = x;
    pts[i * 2 + 1] = y;
    const m = Math.hypot(x, y);
    if (m > maxR) maxR = m;
  }
  for (let i = 0; i < (NPTS + 1) * 2; i++) pts[i] /= maxR;
  ratioReadout.textContent = R + ' : ' + r;
  dReadout.textContent = d.toFixed(1);
  passReadout.textContent = String(plate).padStart(2, '0');
}

function layout() {
  const w = Math.max(2, stage.clientWidth);
  const h = Math.max(2, stage.clientHeight);
  if (w === width && h === height) return;
  width = w;
  height = h;
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  cx = width / 2;
  cy = height / 2;
  scale = Math.min(width, height) * VIEW;
  traceIdx = 0;
  mode = 'trace';
  ctx.fillStyle = '#0d0b09';
  ctx.fillRect(0, 0, width, height);
}

function at(i) {
  return [cx + pts[i * 2] * scale, cy + pts[i * 2 + 1] * scale];
}

function render(dt) {
  layout();
  ctx.fillStyle = 'rgba(' + BG_RGB + ', ' + (1 - Math.exp(-dt / GHOST_TAU)).toFixed(5) + ')';
  ctx.fillRect(0, 0, width, height);

  const ink = INKS[(plate - 1) % INKS.length];
  if (mode === 'trace') {
    const prev = traceIdx;
    traceIdx = Math.min(NPTS, traceIdx + (dt * NPTS) / CURVE_SECONDS);
    const k0 = Math.floor(prev);
    const k1 = Math.floor(traceIdx);
    if (k1 > k0) {
      ctx.strokeStyle = ink[0];
      ctx.lineWidth = 1.25;
      ctx.globalAlpha = 0.62;
      ctx.beginPath();
      const [x0, y0] = at(k0);
      ctx.moveTo(x0, y0);
      for (let k = k0 + 1; k <= k1; k++) {
        const [x, y] = at(k);
        ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    const pi = Math.min(NPTS, Math.floor(traceIdx));
    const [pnx, pny] = at(pi);
    penX = pnx;
    penY = pny;
    if (traceIdx >= NPTS) {
      mode = 'dwell';
      dwell = 0;
    }
  } else {
    dwell += dt;
    if (dwell >= DWELL_SECONDS) {
      curveIndex = (curveIndex + 1) % CURVES.length;
      plate = (plate % CURVES.length) + 1;
      buildCurve();
      traceIdx = 0;
      mode = 'trace';
    }
  }

  // Pen glow.
  ctx.globalCompositeOperation = 'lighter';
  ctx.drawImage(sprite, penX - SPRITE_PX / 2, penY - SPRITE_PX / 2, SPRITE_PX, SPRITE_PX);
  ctx.globalCompositeOperation = 'source-over';
}

layout();
buildCurve();
// Ink most of the first curve before the first frame so the plate already reads as lace.
{
  const pre = Math.floor((5.6 * NPTS) / CURVE_SECONDS);
  const ink = INKS[0];
  ctx.strokeStyle = ink[0];
  ctx.lineWidth = 1.3;
  ctx.globalAlpha = 0.75;
  ctx.beginPath();
  const [x0, y0] = at(0);
  ctx.moveTo(x0, y0);
  for (let k = 1; k <= pre; k++) {
    const [x, y] = at(k);
    ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.globalAlpha = 1;
  const [pnx, pny] = at(pre);
  penX = pnx;
  penY = pny;
  traceIdx = pre;
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.12, (now - last) / 1000);
  last = now;
  render(dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.addEventListener('resize', layout);
