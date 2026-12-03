/**
 * Pixelation resolves as the image streams in.
 *
 * The plate is held in a fixed internal buffer. Each frame it is re-drawn by down-sampling
 * that buffer to fewer and fewer cells and up-scaling with smoothing disabled, so the
 * mosaic refines block by block until it reaches full resolution. A scan band and live
 * readouts carry the "feed" fiction; the cycle then collapses and streams again.
 */

// --- Tunables ---------------------------------------------------------------------------------
const IW = 480; // internal buffer width
const IH = 300; // internal buffer height
const MAX_BLOCK = 46; // opening mosaic cell size, px
const RESOLVE = 4.2; // seconds from full mosaic to full resolution
const HOLD = 1.8; // seconds the resolved plate holds
const COLLAPSE = 0.6; // seconds of re-sync collapse before the next stream
const TAIL = 0.3; // breath before the loop restarts
const CYCLE = RESOLVE + HOLD + COLLAPSE + TAIL;
const SCAN_H = 26; // height of the travelling scan band, px
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const pctEl = document.querySelector('[data-pct]');
const rateEl = document.querySelector('[data-rate]');
const statusEl = document.querySelector('[data-status]');

const tiny = document.createElement('canvas');
const tctx = tiny.getContext('2d');

const src = document.createElement('canvas');
src.width = IW;
src.height = IH;
const sctx = src.getContext('2d');

const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - ((-2 * t + 2) ** 2) / 2);

let t0 = 0;

function frame(now) {
  if (!t0) t0 = now;
  const t = ((now - t0) / 1000) % CYCLE;
  let p; // 0 = full mosaic, 1 = fully resolved
  let status;
  let sy = -1000; // scan band position
  if (t < RESOLVE) {
    p = easeInOut(t / RESOLVE);
    status = 'STREAMING';
    sy = (t / RESOLVE) * IH;
  } else if (t < RESOLVE + HOLD) {
    p = 1;
    status = 'SIGNAL LOCKED';
  } else {
    p = 1 - (t - RESOLVE - HOLD) / COLLAPSE;
    status = 'RE-SYNC';
    sy = (1 - (t - RESOLVE - HOLD) / COLLAPSE) * IH;
  }

  const block = Math.max(1, Math.round(MAX_BLOCK + (1 - MAX_BLOCK) * p));
  tiny.width = Math.max(1, Math.ceil(IW / block));
  tiny.height = Math.max(1, Math.ceil(IH / block));
  tctx.imageSmoothingEnabled = true;
  tctx.drawImage(src, 0, 0, tiny.width, tiny.height);

  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(tiny, 0, 0, IW, IH);

  if (sy > -SCAN_H && sy < IH) {
    const y = Math.max(0, Math.min(IH - SCAN_H, sy));
    ctx.fillStyle = 'rgba(244, 241, 234, 0.10)';
    ctx.fillRect(0, y, IW, SCAN_H);
    ctx.fillStyle = 'rgba(244, 241, 234, 0.85)';
    ctx.fillRect(0, y, IW, 2);
  }

  pctEl.textContent = String(Math.round(p * 100)).padStart(3, '0');
  rateEl.textContent = `${(p < 1 ? 24 * (1 - p) + 1.5 : 0.4).toFixed(1)} MB/s`;
  statusEl.textContent = status;
  requestAnimationFrame(frame);
}

function drawCover(context, image, w, h) {
  const s = Math.max(w / image.naturalWidth, h / image.naturalHeight);
  const dw = image.naturalWidth * s;
  const dh = image.naturalHeight * s;
  context.drawImage(image, (w - dw) / 2, (h - dh) / 2, dw, dh);
}

const plate = new Image();
plate.src = '/assets/abstract-05.jpg';
plate.onload = () => {
  drawCover(sctx, plate, IW, IH);
  requestAnimationFrame(frame);
};
