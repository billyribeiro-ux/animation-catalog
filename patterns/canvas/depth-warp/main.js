/**
 * Depth warp: 2.5D depth-map displacement on a 2D canvas. Near pixels (bright in the depth
 * map) shift further than far pixels (dark) as the camera orbits smoothly or follows the
 * pointer.
 */

// --- Tunables ---------------------------------------------------------------------------------
const COLOR_SRC = '/assets/depth-color.jpg';
const DEPTH_SRC = '/assets/depth-map.jpg';
const CANVAS_W = 480;
const CANVAS_H = 270;
const STRENGTH_X = 24; // max horizontal pixel displacement
const STRENGTH_Y = 12; // max vertical pixel displacement
const ORBIT_PERIOD = 3.2; // seconds per ambient parallax orbit
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d', { willReadFrequently: true });
canvas.width = CANVAS_W;
canvas.height = CANVAS_H;

const outImage = ctx.createImageData(CANVAS_W, CANVAS_H);
const outData = outImage.data;

let colorData = null;
let depthData = null;
let pointerActive = false;
let targetX = 0;
let targetY = 0;
let currentX = 0;
let currentY = 0;

window.addEventListener('pointermove', (e) => {
  pointerActive = true;
  targetX = (e.clientX / window.innerWidth) * 2 - 1;
  targetY = (e.clientY / window.innerHeight) * 2 - 1;
});
window.addEventListener('pointerleave', () => {
  pointerActive = false;
});

function sampleImage(img) {
  const off = document.createElement('canvas');
  off.width = CANVAS_W;
  off.height = CANVAS_H;
  const octx = off.getContext('2d');
  const scale = Math.max(CANVAS_W / img.naturalWidth, CANVAS_H / img.naturalHeight);
  const drawW = img.naturalWidth * scale;
  const drawH = img.naturalHeight * scale;
  octx.drawImage(img, (CANVAS_W - drawW) * 0.5, (CANVAS_H - drawH) * 0.5, drawW, drawH);
  return octx.getImageData(0, 0, CANVAS_W, CANVAS_H).data;
}

function loadImage(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.src = src;
    if (img.complete && img.naturalWidth > 0) resolve(img);
    else img.addEventListener('load', () => resolve(img));
  });
}

Promise.all([loadImage(COLOR_SRC), loadImage(DEPTH_SRC)]).then(([colorImg, depthImg]) => {
  colorData = sampleImage(colorImg);
  const rawDepth = sampleImage(depthImg);
  depthData = new Float32Array(CANVAS_W * CANVAS_H);
  for (let i = 0, p = 0; i < depthData.length; i++, p += 4) {
    // Normalize depth to [-0.5, 0.5] so mid-ground stays anchored.
    depthData[i] = rawDepth[p] / 255 - 0.5;
  }
  render(0);
});

function render(now) {
  if (!colorData || !depthData) return;

  const angle = (now / ORBIT_PERIOD) * Math.PI * 2;
  const ox = pointerActive ? targetX : Math.sin(angle);
  const oy = pointerActive ? targetY : Math.cos(angle * 2) * 0.55;
  currentX += (ox - currentX) * 0.14;
  currentY += (oy - currentY) * 0.14;

  const dxScale = currentX * STRENGTH_X;
  const dyScale = currentY * STRENGTH_Y;
  const w = CANVAS_W;
  const h = CANVAS_H;
  const maxX = w - 1;
  const maxY = h - 1;

  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      const idx = row + x;
      const d = depthData[idx];
      let sx = Math.round(x - d * dxScale);
      let sy = Math.round(y - d * dyScale);
      if (sx < 0) sx = 0;
      else if (sx > maxX) sx = maxX;
      if (sy < 0) sy = 0;
      else if (sy > maxY) sy = maxY;

      const si = (sy * w + sx) << 2;
      const oi = idx << 2;
      outData[oi] = colorData[si];
      outData[oi + 1] = colorData[si + 1];
      outData[oi + 2] = colorData[si + 2];
      outData[oi + 3] = 255;
    }
  }

  ctx.putImageData(outImage, 0, 0);
}

function frame(ms) {
  render(ms / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
