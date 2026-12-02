/**
 * Perlin Warp Image.
 *
 * Samples a local artwork into a compact 2D pixel buffer (<= 480x300, scaled smoothly via CSS),
 * evaluates a 2D Perlin gradient noise field on a coarse vertex lattice, bilinearly interpolates
 * displacement vectors per pixel, and remaps RGB channels with subtle chromatic shear.
 */

// --- Tunables ---------------------------------------------------------------------------------
const IMAGE_SRC = '/assets/abstract-02.jpg'; // source image warped by Perlin noise
const BUFFER_W = 420; // internal processing buffer width (<= 480 for fast software rendering)
const BUFFER_H = 264; // internal processing buffer height (16:10 aspect)
const CELL_SIZE = 12; // pixel spacing of the Perlin displacement lattice
const NOISE_FREQ = 0.011; // spatial frequency of the Perlin noise field
const WARP_AMP = 34; // maximum pixel displacement amplitude
const WARP_SPEED = 1.15; // rate at which the Perlin field evolves over time
const CHROMA_SHIFT = 0.22; // fractional RGB separation along the warp vector
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
canvas.width = BUFFER_W;
canvas.height = BUFFER_H;
const ctx = canvas.getContext('2d');

// Pre-allocated pixel buffers and coarse Perlin displacement lattice (zero per-frame allocations).
const dstImg = ctx.createImageData(BUFFER_W, BUFFER_H);
const dst = dstImg.data;
let src = new Uint8ClampedArray(BUFFER_W * BUFFER_H * 4);

const gridCols = Math.ceil(BUFFER_W / CELL_SIZE) + 1;
const gridRows = Math.ceil(BUFFER_H / CELL_SIZE) + 1;
const dispX = new Float32Array(gridCols * gridRows);
const dispY = new Float32Array(gridCols * gridRows);

// Classic 2D Perlin gradient noise lookup tables.
const PERM = new Uint8Array(512);
const GRAD = [
  [1, 1], [-1, 1], [1, -1], [-1, -1],
  [1, 0], [-1, 0], [0, 1], [0, -1],
];
{
  const p = new Uint8Array(256);
  for (let i = 0; i < 256; i++) p[i] = i;
  let s = 7919;
  for (let i = 255; i > 0; i--) {
    s = (s * 16807) % 2147483647;
    const j = s % (i + 1);
    const tmp = p[i];
    p[i] = p[j];
    p[j] = tmp;
  }
  for (let i = 0; i < 512; i++) PERM[i] = p[i & 255];
}

function fade(t) {
  return t * t * t * (t * (t * 6 - 15) + 10);
}

function perlin2D(x, y) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const X = xi & 255;
  const Y = yi & 255;
  const u = fade(xf);
  const v = fade(yf);

  const g00 = GRAD[PERM[PERM[X] + Y] & 7];
  const g10 = GRAD[PERM[PERM[X + 1] + Y] & 7];
  const g01 = GRAD[PERM[PERM[X] + Y + 1] & 7];
  const g11 = GRAD[PERM[PERM[X + 1] + Y + 1] & 7];

  const n00 = g00[0] * xf + g00[1] * yf;
  const n10 = g10[0] * (xf - 1) + g10[1] * yf;
  const n01 = g01[0] * xf + g01[1] * (yf - 1);
  const n11 = g11[0] * (xf - 1) + g11[1] * (yf - 1);

  const nx0 = n00 + u * (n10 - n00);
  const nx1 = n01 + u * (n11 - n01);
  return nx0 + v * (nx1 - nx0);
}

// Cover-fit an image source into an offscreen buffer to extract raw RGBA source pixels.
const off = document.createElement('canvas');
off.width = BUFFER_W;
off.height = BUFFER_H;
const octx = off.getContext('2d', { willReadFrequently: true });

function bakeFallback() {
  const g = octx.createLinearGradient(0, 0, BUFFER_W, BUFFER_H);
  g.addColorStop(0, '#1e2436');
  g.addColorStop(0.5, '#d86c3b');
  g.addColorStop(1, '#f0d8b8');
  octx.fillStyle = g;
  octx.fillRect(0, 0, BUFFER_W, BUFFER_H);
  src = octx.getImageData(0, 0, BUFFER_W, BUFFER_H).data;
}

function bakeImage(img) {
  const imgRatio = img.naturalWidth / Math.max(1, img.naturalHeight);
  const bufRatio = BUFFER_W / BUFFER_H;
  let drawW = BUFFER_W;
  let drawH = BUFFER_H;
  let drawX = 0;
  let drawY = 0;
  if (imgRatio > bufRatio) {
    drawW = BUFFER_H * imgRatio;
    drawX = (BUFFER_W - drawW) * 0.5;
  } else {
    drawH = BUFFER_W / imgRatio;
    drawY = (BUFFER_H - drawH) * 0.5;
  }
  octx.clearRect(0, 0, BUFFER_W, BUFFER_H);
  octx.drawImage(img, drawX, drawY, drawW, drawH);
  src = octx.getImageData(0, 0, BUFFER_W, BUFFER_H).data;
}

function render(now) {
  const t = now * WARP_SPEED;

  // Evaluate Perlin noise displacement vectors at coarse lattice intersections.
  for (let gy = 0; gy < gridRows; gy++) {
    const py = gy * CELL_SIZE * NOISE_FREQ;
    const rowOff = gy * gridCols;
    for (let gx = 0; gx < gridCols; gx++) {
      const px = gx * CELL_SIZE * NOISE_FREQ;
      const nx =
        perlin2D(px + t * 0.65, py + Math.sin(t * 0.45) * 0.7) +
        0.45 * perlin2D(px * 2.1 - t * 0.9 + 11.3, py * 2.1 + t * 0.5 + 4.7);
      const ny =
        perlin2D(px + 23.1 - t * 0.5, py + 17.4 + t * 0.72) +
        0.45 * perlin2D(px * 2.1 + t * 0.7 + 31.2, py * 2.1 - t * 0.8 + 9.1);
      dispX[rowOff + gx] = nx * WARP_AMP;
      dispY[rowOff + gx] = ny * WARP_AMP;
    }
  }

  const maxX = BUFFER_W - 1;
  const maxY = BUFFER_H - 1;
  const invCell = 1 / CELL_SIZE;

  // Bilinearly interpolate displacement per pixel and sample warped RGB channels.
  for (let y = 0; y < BUFFER_H; y++) {
    const fy = y * invCell;
    const gy = fy | 0;
    const ty = fy - gy;
    const itY = 1 - ty;
    const r0 = gy * gridCols;
    const r1 = r0 + gridCols;
    const rowDst = y * BUFFER_W * 4;

    for (let x = 0; x < BUFFER_W; x++) {
      const fx = x * invCell;
      const gx = fx | 0;
      const tx = fx - gx;
      const itX = 1 - tx;

      const w00 = itX * itY;
      const w10 = tx * itY;
      const w01 = itX * ty;
      const w11 = tx * ty;

      const i00 = r0 + gx;
      const i10 = i00 + 1;
      const i01 = r1 + gx;
      const i11 = i01 + 1;

      const dx = dispX[i00] * w00 + dispX[i10] * w10 + dispX[i01] * w01 + dispX[i11] * w11;
      const dy = dispY[i00] * w00 + dispY[i10] * w10 + dispY[i01] * w01 + dispY[i11] * w11;

      // Base sample coordinate (green channel).
      let sx = (x + dx) | 0;
      let sy = (y + dy) | 0;
      if (sx < 0) sx = 0;
      else if (sx > maxX) sx = maxX;
      if (sy < 0) sy = 0;
      else if (sy > maxY) sy = maxY;

      // Subtle chromatic offset along the warp vector for red and blue channels.
      const shiftX = (dx * CHROMA_SHIFT) | 0;
      const shiftY = (dy * CHROMA_SHIFT) | 0;

      let rx = sx + shiftX;
      let ry = sy + shiftY;
      if (rx < 0) rx = 0;
      else if (rx > maxX) rx = maxX;
      if (ry < 0) ry = 0;
      else if (ry > maxY) ry = maxY;

      let bx = sx - shiftX;
      let by = sy - shiftY;
      if (bx < 0) bx = 0;
      else if (bx > maxX) bx = maxX;
      if (by < 0) by = 0;
      else if (by > maxY) by = maxY;

      const dIdx = rowDst + x * 4;
      dst[dIdx] = src[(ry * BUFFER_W + rx) * 4];
      dst[dIdx + 1] = src[(sy * BUFFER_W + sx) * 4 + 1];
      dst[dIdx + 2] = src[(by * BUFFER_W + bx) * 4 + 2];
      dst[dIdx + 3] = 255;
    }
  }

  ctx.putImageData(dstImg, 0, 0);
}

bakeFallback();
render(0);

const img = new Image();
img.decoding = 'async';
img.onload = () => {
  bakeImage(img);
  render(performance.now() / 1000);
};
img.src = IMAGE_SRC;

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
