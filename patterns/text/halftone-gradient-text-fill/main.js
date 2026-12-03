/**
 * Halftone Gradient Text Fill.
 * Draws a shifting duotone gradient and a 24-degree halftone dot screen whose dot radii pulse
 * smoothly in a flowing diagonal wave, clipped cleanly inside a large display wordmark via
 * 2D canvas compositing.
 */

// --- Tunables ---------------------------------------------------------------------------------
const WORD = 'HALFTONE';
const CYCLE = 3.6; // seconds for one full halftone wave shift
const CELL = 15; // px spacing between halftone screen dots
const SCREEN_ANGLE = 24; // degrees rotation of the halftone screen grid
const INK_A = [28, 61, 255]; // cobalt duotone ink
const INK_B = [255, 59, 47]; // vermilion duotone ink
const INK_C = [255, 184, 38]; // warm ochre highlight ink
const WARMUP = 0.2; // seconds offset on load
// ---------------------------------------------------------------------------------------------

const wrap = document.querySelector('[data-wrap]');
const canvas = document.querySelector('[data-canvas]');
const phaseEl = document.querySelector('[data-phase]');
const ctx = canvas.getContext('2d');

const maskCanvas = document.createElement('canvas');
const maskCtx = maskCanvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const RAD = (SCREEN_ANGLE * Math.PI) / 180;
const COS = Math.cos(RAD);
const SIN = Math.sin(RAD);

let width = 1;
let height = 1;
let fontSize = 180;
let bounds = { x0: 0, y0: 0, x1: 1, y1: 1 };

function buildMask() {
  width = Math.max(1, wrap.clientWidth);
  height = Math.max(1, wrap.clientHeight);
  const pw = Math.round(width * DPR);
  const ph = Math.round(height * DPR);

  canvas.width = pw;
  canvas.height = ph;
  maskCanvas.width = pw;
  maskCanvas.height = ph;

  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  maskCtx.setTransform(DPR, 0, 0, DPR, 0, 0);

  // Size the wordmark cleanly to fill ~90% of the stage width without clipping.
  const testSize = 200;
  maskCtx.font = `900 ${testSize}px "Mona Sans Var", sans-serif`;
  const measured = maskCtx.measureText(WORD).width;
  fontSize = Math.min(height * 0.78, (width * 0.92 * testSize) / Math.max(1, measured));

  maskCtx.clearRect(0, 0, width, height);
  maskCtx.font = `900 ${fontSize.toFixed(1)}px "Mona Sans Var", sans-serif`;
  maskCtx.textAlign = 'center';
  maskCtx.textBaseline = 'middle';
  maskCtx.fillStyle = '#000';
  maskCtx.fillText(WORD, width * 0.5, height * 0.52);

  const halfW = Math.min(width * 0.5, maskCtx.measureText(WORD).width * 0.52);
  const halfH = fontSize * 0.5;
  bounds = {
    x0: Math.max(0, width * 0.5 - halfW),
    x1: Math.min(width, width * 0.5 + halfW),
    y0: Math.max(0, height * 0.52 - halfH),
    y1: Math.min(height, height * 0.52 + halfH),
  };
}

function mixColor(a, b, t) {
  const r = Math.round(a[0] + (b[0] - a[0]) * t);
  const g = Math.round(a[1] + (b[1] - a[1]) * t);
  const bl = Math.round(a[2] + (b[2] - a[2]) * t);
  return `rgb(${r}, ${g}, ${bl})`;
}

function render(now) {
  const phase = ((now + WARMUP) % CYCLE) / CYCLE;
  const shift = phase * Math.PI * 2;
  const cx = width * 0.5;
  const cy = height * 0.52;

  ctx.globalCompositeOperation = 'source-over';
  ctx.clearRect(0, 0, width, height);

  // Flowing duotone gradient base inside the wordmark bounds.
  const gx = Math.cos(shift) * width * 0.32;
  const grad = ctx.createLinearGradient(bounds.x0 - gx * 0.4, bounds.y0, bounds.x1 + gx * 0.4, bounds.y1);
  const c0 = mixColor(INK_A, INK_B, 0.5 + 0.5 * Math.sin(shift));
  const c1 = mixColor(INK_B, INK_C, 0.5 + 0.5 * Math.cos(shift));
  const c2 = mixColor(INK_C, INK_A, 0.5 + 0.5 * Math.sin(shift + 2.1));
  grad.addColorStop(0, c0);
  grad.addColorStop(0.52, c1);
  grad.addColorStop(1, c2);
  ctx.fillStyle = grad;
  ctx.fillRect(bounds.x0, bounds.y0, bounds.x1 - bounds.x0, bounds.y1 - bounds.y0);

  // Angled halftone screen dots whose radii wave across the letterforms.
  const spanX = (bounds.x1 - bounds.x0) * 0.62;
  const spanY = (bounds.y1 - bounds.y0) * 0.8;
  const cols = Math.ceil(spanX / CELL) + 1;
  const rows = Math.ceil(spanY / CELL) + 1;

  ctx.fillStyle = '#141538';
  ctx.beginPath();
  for (let r = -rows; r <= rows; r++) {
    for (let c = -cols; c <= cols; c++) {
      const lx = c * CELL;
      const ly = r * CELL;
      const x = cx + lx * COS - ly * SIN;
      const y = cy + lx * SIN + ly * COS;
      if (x < bounds.x0 - CELL || x > bounds.x1 + CELL || y < bounds.y0 - CELL || y > bounds.y1 + CELL) {
        continue;
      }
      const nx = (x - bounds.x0) / Math.max(1, bounds.x1 - bounds.x0);
      const ny = (y - bounds.y0) / Math.max(1, bounds.y1 - bounds.y0);
      const wave = 0.5 + 0.5 * Math.sin(nx * Math.PI * 2.8 - ny * 1.2 - shift);
      const radius = CELL * (0.08 + 0.44 * wave);
      ctx.moveTo(x + radius, y);
      ctx.arc(x, y, radius, 0, Math.PI * 2);
    }
  }
  ctx.fill();

  // Clip the animated halftone field strictly to the display wordmark silhouette.
  ctx.globalCompositeOperation = 'destination-in';
  ctx.drawImage(maskCanvas, 0, 0, width, height);

  // Subtle registration keyline around the clipped wordmark for crisp print definition.
  ctx.globalCompositeOperation = 'source-over';
  ctx.font = `900 ${fontSize.toFixed(1)}px "Mona Sans Var", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = 'rgba(22, 21, 28, 0.82)';
  ctx.strokeText(WORD, width * 0.5, height * 0.52);

  phaseEl.textContent = `${String(Math.round(phase * 360)).padStart(3, '0')}°`;
}

document.fonts.load('900 180px "Mona Sans Var"').then(() => {
  buildMask();
  render(0);
  new ResizeObserver(() => {
    buildMask();
    render(performance.now() / 1000);
  }).observe(wrap);

  function frame(ms) {
    render(ms / 1000);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
});
