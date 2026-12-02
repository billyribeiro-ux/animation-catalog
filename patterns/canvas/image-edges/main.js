/**
 * Image edges. Computes a 3x3 Sobel gradient field on a compact offscreen buffer and animates
 * a luminous scanwave that sweeps across the image, highlighting detected contours in cyan and
 * amber.
 */

// --- Tunables ---------------------------------------------------------------------------------
const IMAGE_SRC = '/assets/depth-color.jpg';
const BUFFER_W = 360; // offscreen Sobel computation width
const BUFFER_H = 225; // offscreen Sobel computation height
const BASE_THRESHOLD = 0.14; // minimum Sobel magnitude to illuminate
const SCAN_PERIOD = 3.6; // seconds per horizontal contour scanwave
const BG_RGB = [7, 10, 16];
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const off = document.createElement('canvas');
off.width = BUFFER_W;
off.height = BUFFER_H;
const octx = off.getContext('2d');
const outImage = octx.createImageData(BUFFER_W, BUFFER_H);

let width = 1;
let height = 1;
let edgeMag = null;
let edgeAngle = null;

function computeSobel(img) {
  const tmp = document.createElement('canvas');
  tmp.width = BUFFER_W;
  tmp.height = BUFFER_H;
  const tctx = tmp.getContext('2d');
  tctx.drawImage(img, 0, 0, BUFFER_W, BUFFER_H);
  const data = tctx.getImageData(0, 0, BUFFER_W, BUFFER_H).data;

  const luma = new Float32Array(BUFFER_W * BUFFER_H);
  for (let i = 0; i < BUFFER_W * BUFFER_H; i++) {
    const p = i * 4;
    luma[i] = (0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2]) / 255;
  }

  edgeMag = new Float32Array(BUFFER_W * BUFFER_H);
  edgeAngle = new Float32Array(BUFFER_W * BUFFER_H);

  for (let y = 1; y < BUFFER_H - 1; y++) {
    for (let x = 1; x < BUFFER_W - 1; x++) {
      const i = y * BUFFER_W + x;
      const tl = luma[i - BUFFER_W - 1];
      const t = luma[i - BUFFER_W];
      const tr = luma[i - BUFFER_W + 1];
      const l = luma[i - 1];
      const r = luma[i + 1];
      const bl = luma[i + BUFFER_W - 1];
      const b = luma[i + BUFFER_W];
      const br = luma[i + BUFFER_W + 1];
      const gx = -tl - 2 * l - bl + tr + 2 * r + br;
      const gy = -tl - 2 * t - tr + bl + 2 * b + br;
      edgeMag[i] = Math.min(1, Math.hypot(gx, gy) * 1.15);
      edgeAngle[i] = Math.atan2(gy, gx);
    }
  }
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function draw(now) {
  ctx.fillStyle = '#070a10';
  ctx.fillRect(0, 0, width, height);
  if (!edgeMag) return;

  const scanU = ((now / SCAN_PERIOD) + 0.25) % 1;
  const data = outImage.data;

  for (let y = 0; y < BUFFER_H; y++) {
    const rowOffset = y * BUFFER_W;
    for (let x = 0; x < BUFFER_W; x++) {
      const i = rowOffset + x;
      const mag = edgeMag[i];
      const u = x / BUFFER_W;
      let dist = Math.abs(u - scanU);
      if (dist > 0.5) dist = 1 - dist;
      const boost = Math.exp(-((dist / 0.14) ** 2));

      const threshold = BASE_THRESHOLD * (1 - 0.55 * boost);
      const strength = mag > threshold ? Math.min(1, (mag - threshold) / (1 - threshold) * (1.2 + boost * 1.6)) : 0;

      const p = i * 4;
      if (strength > 0) {
        // Blend cyan (#5ee7ff) and warm amber (#ff9e5e) by gradient orientation + scan boost
        const warm = 0.5 + 0.5 * Math.sin(edgeAngle[i] * 2 + now * 0.8);
        const cr = 94 + (255 - 94) * warm * boost;
        const cg = 231 + (158 - 231) * warm * boost;
        const cb = 255 + (94 - 255) * warm * boost;
        data[p] = Math.round(BG_RGB[0] + (cr - BG_RGB[0]) * strength);
        data[p + 1] = Math.round(BG_RGB[1] + (cg - BG_RGB[1]) * strength);
        data[p + 2] = Math.round(BG_RGB[2] + (cb - BG_RGB[2]) * strength);
        data[p + 3] = 255;
      } else {
        data[p] = BG_RGB[0];
        data[p + 1] = BG_RGB[1];
        data[p + 2] = BG_RGB[2];
        data[p + 3] = 255;
      }
    }
  }

  octx.putImageData(outImage, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(off, 0, 0, width, height);

  // Subtle vertical scanline beam
  const beamX = scanU * width;
  const grad = ctx.createLinearGradient(beamX - 40, 0, beamX + 40, 0);
  grad.addColorStop(0, 'rgba(94, 231, 255, 0)');
  grad.addColorStop(0.5, 'rgba(94, 231, 255, 0.22)');
  grad.addColorStop(1, 'rgba(94, 231, 255, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(beamX - 40, 0, 80, height);
}

const img = new Image();
img.src = IMAGE_SRC;
img.onload = () => computeSobel(img);
if (img.complete && img.naturalWidth > 0) computeSobel(img);

new ResizeObserver(layout).observe(hero);
layout();

function frame(now) {
  draw(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
