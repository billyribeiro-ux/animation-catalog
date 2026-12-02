/**
 * RGB prism separation: splits a photograph once into three pure additive R, G, B offscreen
 * plates and composites them under 'lighter' blending on a rhythmic pulse that disperses and
 * snaps crisply back to clean registration.
 */

// --- Tunables ---------------------------------------------------------------------------------
const IMAGE_SRC = '/assets/sequence/frame-024.jpg'; // high-contrast chrome plate
const CANVAS_W = 800; // composition width
const CANVAS_H = 500; // composition height (16:10)
const CYCLE_SEC = 2.6; // seconds per full pulse-and-snapback cycle
const MAX_SPLIT_X = 24; // peak horizontal dispersion per outer channel in px
const MAX_SPLIT_Y = 7; // subtle vertical prism tilt in px
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d', { alpha: false });
const rEl = document.querySelector('[data-r]');
const gEl = document.querySelector('[data-g]');
const bEl = document.querySelector('[data-b]');
const statusEl = document.querySelector('[data-status]');

canvas.width = CANVAS_W;
canvas.height = CANVAS_H;

let plates = null;
let startSec = performance.now() / 1000;

function extractRGBPlates(img) {
  const srcCanvas = document.createElement('canvas');
  srcCanvas.width = CANVAS_W;
  srcCanvas.height = CANVAS_H;
  const sctx = srcCanvas.getContext('2d');

  // Cover-fit source image cleanly.
  const imgRatio = img.naturalWidth / img.naturalHeight;
  const bufRatio = CANVAS_W / CANVAS_H;
  let sx = 0;
  let sy = 0;
  let sw = img.naturalWidth;
  let sh = img.naturalHeight;
  if (imgRatio > bufRatio) {
    sw = img.naturalHeight * bufRatio;
    sx = (img.naturalWidth - sw) * 0.5;
  } else {
    sh = img.naturalWidth / bufRatio;
    sy = (img.naturalHeight - sh) * 0.5;
  }
  sctx.drawImage(img, sx, sy, sw, sh, 0, 0, CANVAS_W, CANVAS_H);
  const src = sctx.getImageData(0, 0, CANVAS_W, CANVAS_H).data;

  const makeChannel = (chOffset) => {
    const c = document.createElement('canvas');
    c.width = CANVAS_W;
    c.height = CANVAS_H;
    const cctx = c.getContext('2d');
    const out = cctx.createImageData(CANVAS_W, CANVAS_H);
    const d = out.data;
    for (let i = 0; i < src.length; i += 4) {
      d[i + chOffset] = src[i + chOffset];
      d[i + 3] = 255;
    }
    cctx.putImageData(out, 0, 0);
    return c;
  };

  return {
    r: makeChannel(0),
    g: makeChannel(1),
    b: makeChannel(2),
  };
}

// Rhythmic pulse envelope: clean registration -> smooth dispersion swell -> taut damped snap-back.
function pulseEnvelope(phase) {
  if (phase < 0.16) return 0; // clean registration hold
  if (phase < 0.62) {
    // Broad expressive prism separation (~1.2s per 2.6s cycle).
    const u = (phase - 0.16) / 0.46;
    return Math.sin(u * Math.PI);
  }
  if (phase < 0.84) {
    // Crisp under-damped snap-back settling to zero registration.
    const u = (phase - 0.62) / 0.22;
    return -0.22 * Math.sin(u * Math.PI * 2) * Math.exp(-3.4 * u);
  }
  return 0;
}

function render(nowSec) {
  if (!plates) return;
  const elapsed = nowSec - startSec;
  const phase = (elapsed % CYCLE_SEC) / CYCLE_SEC;
  const env = pulseEnvelope(phase);

  // Alternate dispersion angle subtly across cycles so each pulse feels alive.
  const tiltSign = Math.floor(elapsed / CYCLE_SEC) % 2 === 0 ? 1 : -1;
  const rx = env * MAX_SPLIT_X;
  const ry = env * MAX_SPLIT_Y * tiltSign;
  const gx = -env * (MAX_SPLIT_X * 0.14);
  const gy = -env * (MAX_SPLIT_Y * 0.4) * tiltSign;
  const bx = -env * MAX_SPLIT_X;
  const by = -env * MAX_SPLIT_Y * tiltSign;

  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = '#050608';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  // Additive RGB compositing restores the exact original image when offsets equal 0.
  ctx.globalCompositeOperation = 'lighter';
  ctx.drawImage(plates.r, rx, ry);
  ctx.drawImage(plates.g, gx, gy);
  ctx.drawImage(plates.b, bx, by);
  ctx.globalCompositeOperation = 'source-over';

  const fmt = (v) => `${v >= 0 ? '+' : ''}${v.toFixed(1)} px`;
  rEl.textContent = fmt(rx);
  gEl.textContent = fmt(gx);
  bEl.textContent = fmt(bx);
  const absEnv = Math.abs(env);
  statusEl.textContent = absEnv > 0.35 ? 'PRISM SPLIT' : absEnv > 0.03 ? 'SNAP REGISTRATION' : 'LOCKED CLEAN';
}

const img = new Image();
img.src = IMAGE_SRC;
img.onload = () => {
  plates = extractRGBPlates(img);
  startSec = performance.now() / 1000;
  render(startSec);
  function frame(now) {
    render(now / 1000);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
};
