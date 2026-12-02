/**
 * Pointer-driven local swirl distortion on a 2D canvas.
 *
 * Pixels within a circular field around the pointer are rotated by an angle that decays
 * quadratically to zero at the outer boundary, winding the underlying striped artwork into
 * a seamless spiral vortex without disturbing the rest of the frame.
 */

// --- Tunables ---------------------------------------------------------------------------------
const IMAGE_SRC = '/assets/abstract-03.jpg'; // striped artwork that reveals spiral arms clearly
const BUF_W = 420; // internal pixel-processing buffer width
const BUF_H = 236; // internal pixel-processing buffer height
const RADIUS_RATIO = 0.48; // swirl radius as a fraction of viewport height
const REST_ANGLE = 1.65; // radians of core rotation before hover
const HOVER_ANGLE = 6.1; // peak radians of core rotation while hovered
const CHROMA_TWIST = 0.16; // radians separating R and B channels inside the vortex
const FOLLOW_RATE = 4.2; // exponential follow rate toward the pointer (1/s)
const REST_POS = [0.71, 0.45]; // initial normalized vortex position before hover
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d', { alpha: false });
const angleEl = document.querySelector('[data-angle]');
const coordsEl = document.querySelector('[data-coords]');
const radiusEl = document.querySelector('[data-radius]');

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

function seedFallbackStripes() {
  const band = 14;
  for (let y = 0; y < BUF_H; y++) {
    offCtx.fillStyle = Math.floor(y / band) % 2 === 0 ? '#181615' : '#e65c32';
    offCtx.fillRect(0, y, BUF_W, 1);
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
  const snap = offCtx.getImageData(0, 0, BUF_W, BUF_H);
  srcBytes = snap.data;
  src32 = new Uint32Array(srcBytes.buffer);
}

seedFallbackStripes();

const img = new Image();
img.src = IMAGE_SRC;
img.onload = () => loadArtwork(img);

let targetX = REST_POS[0];
let targetY = REST_POS[1];
let vortexX = REST_POS[0];
let vortexY = REST_POS[1];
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
  vortexX += (targetX - vortexX) * smooth;
  vortexY += (targetY - vortexY) * smooth;

  let maxAngle = REST_ANGLE;
  let radiusScale = 0.88;
  if (hovered) {
    const elapsed = Math.max(0, now - hoverStart);
    const wind = 1 - Math.exp(-elapsed * 1.15);
    maxAngle = REST_ANGLE + (HOVER_ANGLE - REST_ANGLE) * wind + 0.75 * Math.sin(elapsed * 2.4);
    radiusScale = 0.94 + 0.16 * wind + 0.04 * Math.sin(elapsed * 1.9);
  }

  const cx = vortexX * BUF_W;
  const cy = vortexY * BUF_H;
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

      const u = 1 - Math.sqrt(distSq) * invR;
      const falloff = u * u;
      const theta = maxAngle * falloff;
      const chroma = CHROMA_TWIST * falloff;

      const cosG = Math.cos(theta);
      const sinG = Math.sin(theta);
      const cosR = Math.cos(theta - chroma);
      const sinR = Math.sin(theta - chroma);
      const cosB = Math.cos(theta + chroma);
      const sinB = Math.sin(theta + chroma);

      const rx = Math.max(0, Math.min(BUF_W - 1, (cx + dx * cosR - dy * sinR) | 0));
      const ry = Math.max(0, Math.min(BUF_H - 1, (cy + dx * sinR + dy * cosR) | 0));
      const gx = Math.max(0, Math.min(BUF_W - 1, (cx + dx * cosG - dy * sinG) | 0));
      const gy = Math.max(0, Math.min(BUF_H - 1, (cy + dx * sinG + dy * cosG) | 0));
      const bx = Math.max(0, Math.min(BUF_W - 1, (cx + dx * cosB - dy * sinB) | 0));
      const by = Math.max(0, Math.min(BUF_H - 1, (cy + dx * sinB + dy * cosB) | 0));

      const o = (rowOff + x) * 4;
      dstBytes[o] = srcBytes[(ry * BUF_W + rx) * 4];
      dstBytes[o + 1] = srcBytes[(gy * BUF_W + gx) * 4 + 1];
      dstBytes[o + 2] = srcBytes[(by * BUF_W + bx) * 4 + 2];
      dstBytes[o + 3] = 255;
    }
  }

  ctx.putImageData(dstData, 0, 0);

  const deg = Math.round((maxAngle * 180) / Math.PI);
  angleEl.textContent = `TWIST +${String(deg).padStart(3, '0')}°`;
  radiusEl.textContent = `${Math.round(RADIUS_RATIO * radiusScale * 100)}%`;
  coordsEl.textContent = `${String(Math.round(vortexX * 100)).padStart(2, '0')} · ${String(Math.round(vortexY * 100)).padStart(2, '0')}`;
}

function frame(ms) {
  render(ms / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
