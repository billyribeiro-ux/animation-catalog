/**
 * Pointer-tracked fisheye lens on a 2D canvas.
 *
 * A compact offscreen pixel buffer (420x236) holds the source artwork and maps pixels inside
 * the lens radius through a spherical power curve with subtle RGB chromatic dispersion. Outside
 * the lens the image is copied in one typed-array blit, keeping software rendering fast.
 */

// --- Tunables ---------------------------------------------------------------------------------
const IMAGE_SRC = '/assets/abstract-08.jpg'; // high-contrast mosaic artwork
const BUF_W = 420; // pixel-processing buffer width (scaled up by CSS)
const BUF_H = 236; // pixel-processing buffer height
const RADIUS_RATIO = 0.42; // resting lens radius as a fraction of viewport height
const REST_POWER = 1.15; // barrel magnification strength before hover (center zoom = 1 + power)
const HOVER_POWER = 2.15; // peak barrel magnification strength while hovered
const CHROMA = 0.045; // radial RGB channel split at the glass rim
const FOLLOW_RATE = 5.0; // exponential follow rate toward the pointer (1/s)
const REST_POS = [0.72, 0.4]; // initial normalized lens focus before interaction
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d', { alpha: false });
const reticle = document.querySelector('[data-reticle]');
const readout = document.querySelector('[data-readout]');

canvas.width = BUF_W;
canvas.height = BUF_H;

const offCanvas = document.createElement('canvas');
offCanvas.width = BUF_W;
offCanvas.height = BUF_H;
const offCtx = offCanvas.getContext('2d', { willReadFrequently: true });

const dstData = ctx.createImageData(BUF_W, BUF_H);
const dstBytes = dstData.data;
const dst32 = new Uint32Array(dstBytes.buffer);

let srcBytes = new Uint8ClampedArray(BUF_W * BUF_H * 4);
let src32 = new Uint32Array(srcBytes.buffer);

function seedFallbackMosaic() {
  const tile = 16;
  const colors = ['#1b2333', '#d95d39', '#e8a838', '#2c4a52', '#f0e6d2', '#4c2c4a'];
  for (let y = 0; y < BUF_H; y += tile) {
    for (let x = 0; x < BUF_W; x += tile) {
      const idx = ((x / tile) * 3 + (y / tile) * 5) % colors.length;
      offCtx.fillStyle = colors[idx];
      offCtx.fillRect(x, y, tile - 1, tile - 1);
    }
  }
  const snap = offCtx.getImageData(0, 0, BUF_W, BUF_H);
  srcBytes = snap.data;
  src32 = new Uint32Array(srcBytes.buffer);
}

function loadArtwork(img) {
  const imgRatio = img.naturalWidth / img.naturalHeight;
  const bufRatio = BUF_W / BUF_H;
  let sx = 0;
  let sy = 0;
  let sw = img.naturalWidth;
  let sh = img.naturalHeight;
  if (imgRatio > bufRatio) {
    sw = sh * bufRatio;
    sx = (img.naturalWidth - sw) * 0.5;
  } else {
    sh = sw / bufRatio;
    sy = (img.naturalHeight - sh) * 0.5;
  }
  offCtx.drawImage(img, sx, sy, sw, sh, 0, 0, BUF_W, BUF_H);
  // Subtle geometric calibration lines help the barrel curvature read immediately.
  offCtx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
  offCtx.lineWidth = 1;
  offCtx.beginPath();
  for (let gx = 24; gx < BUF_W; gx += 28) {
    offCtx.moveTo(gx + 0.5, 0);
    offCtx.lineTo(gx + 0.5, BUF_H);
  }
  for (let gy = 20; gy < BUF_H; gy += 28) {
    offCtx.moveTo(0, gy + 0.5);
    offCtx.lineTo(BUF_W, gy + 0.5);
  }
  offCtx.stroke();

  const snap = offCtx.getImageData(0, 0, BUF_W, BUF_H);
  srcBytes = snap.data;
  src32 = new Uint32Array(srcBytes.buffer);
}

seedFallbackMosaic();

const img = new Image();
img.src = IMAGE_SRC;
img.onload = () => loadArtwork(img);

let targetX = REST_POS[0];
let targetY = REST_POS[1];
let lensX = REST_POS[0];
let lensY = REST_POS[1];
let hovered = false;
let hoverStart = 0;
let lastTime = 0;

function onPointer(event) {
  const rect = stage.getBoundingClientRect();
  targetX = Math.max(0.08, Math.min(0.92, (event.clientX - rect.left) / rect.width));
  targetY = Math.max(0.1, Math.min(0.9, (event.clientY - rect.top) / rect.height));
  if (!hovered) {
    hovered = true;
    hoverStart = performance.now() / 1000;
  }
}

stage.addEventListener('pointerenter', onPointer);
stage.addEventListener('pointermove', onPointer);
stage.addEventListener('pointerleave', () => {
  hovered = false;
  targetX = REST_POS[0];
  targetY = REST_POS[1];
});

function render(now) {
  const dt = lastTime ? Math.min(0.35, Math.max(0.001, now - lastTime)) : 0.016;
  lastTime = now;

  const smooth = 1 - Math.exp(-FOLLOW_RATE * dt);
  lensX += (targetX - lensX) * smooth;
  lensY += (targetY - lensY) * smooth;

  let power = REST_POWER;
  let radiusScale = 0.88;
  if (hovered) {
    const elapsed = Math.max(0, now - hoverStart);
    const ramp = 1 - Math.exp(-elapsed * 1.45);
    const pulse = Math.sin(elapsed * 2.8);
    power = REST_POWER + (HOVER_POWER - REST_POWER) * ramp + 0.36 * pulse;
    radiusScale = 0.94 + 0.18 * ramp + 0.05 * Math.cos(elapsed * 2.4);
  }

  const cx = lensX * BUF_W;
  const cy = lensY * BUF_H;
  const radius = RADIUS_RATIO * BUF_H * radiusScale;
  const radiusSq = radius * radius;
  const invR = 1 / radius;

  dst32.set(src32);

  const x0 = Math.max(0, Math.floor(cx - radius));
  const x1 = Math.min(BUF_W - 1, Math.ceil(cx + radius));
  const y0 = Math.max(0, Math.floor(cy - radius));
  const y1 = Math.min(BUF_H - 1, Math.ceil(cy + radius));

  for (let y = y0; y <= y1; y++) {
    const dy = y - cy;
    const dySq = dy * dy;
    const rowOff = y * BUF_W;
    for (let x = x0; x <= x1; x++) {
      const dx = x - cx;
      const distSq = dx * dx + dySq;
      if (distSq >= radiusSq) continue;

      const nrSq = distSq * invR * invR;
      const nr = Math.sqrt(nrSq);
      // Finite center magnification (1 + power) that seamlessly reaches 1.0 at the lens edge.
      const factor = 1 / (1 + power * (1 - nrSq));
      const chromaShift = CHROMA * nrSq;

      const fr = factor * (1 - chromaShift);
      const fg = factor;
      const fb = factor * (1 + chromaShift);

      const rx = Math.max(0, Math.min(BUF_W - 1, (cx + dx * fr) | 0));
      const ry = Math.max(0, Math.min(BUF_H - 1, (cy + dy * fr) | 0));
      const gx = Math.max(0, Math.min(BUF_W - 1, (cx + dx * fg) | 0));
      const gy = Math.max(0, Math.min(BUF_H - 1, (cy + dy * fg) | 0));
      const bx = Math.max(0, Math.min(BUF_W - 1, (cx + dx * fb) | 0));
      const by = Math.max(0, Math.min(BUF_H - 1, (cy + dy * fb) | 0));

      const o = (rowOff + x) * 4;
      const rimShade = 1 - 0.18 * nr * nrSq;
      const spec = dx < 0 && dy < 0 ? Math.max(0, 1 - Math.abs(nr - 0.72) * 8) * 42 : 0;

      dstBytes[o] = Math.min(255, srcBytes[(ry * BUF_W + rx) * 4] * rimShade + spec);
      dstBytes[o + 1] = Math.min(255, srcBytes[(gy * BUF_W + gx) * 4 + 1] * rimShade + spec);
      dstBytes[o + 2] = Math.min(255, srcBytes[(by * BUF_W + bx) * 4 + 2] * rimShade + spec);
      dstBytes[o + 3] = 255;
    }
  }

  ctx.putImageData(dstData, 0, 0);

  // Sync the crisp vector glass ring and telemetry readout to the lens.
  const vw = stage.clientWidth;
  const vh = stage.clientHeight;
  const diam = radius * 2 * (vh / BUF_H);
  reticle.style.width = `${diam.toFixed(1)}px`;
  reticle.style.height = `${diam.toFixed(1)}px`;
  reticle.style.transform = `translate(${(lensX * vw - diam * 0.5).toFixed(1)}px, ${(lensY * vh - diam * 0.5).toFixed(1)}px)`;
  readout.textContent = `MAG ${(1 + power).toFixed(2)}× · ${String(Math.round(lensX * 100)).padStart(2, '0')} / ${String(Math.round(lensY * 100)).padStart(2, '0')}`;
}

function frame(ms) {
  render(ms / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
