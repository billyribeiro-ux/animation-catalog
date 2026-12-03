/**
 * Pixel sort driven by a sweeping noise threshold.
 *
 * The plate is held as source pixel data plus a per-pixel luminance map. Each frame, every
 * column collects runs of pixels brighter than its local threshold — low near the
 * travelling band, rising with distance, wobbling with a sine — sorts each run dark to
 * bright, and writes it back. The result is the classic pixel-sort streaking, animated as
 * a gradient that travels the image.
 */

// --- Tunables ---------------------------------------------------------------------------------
const IW = 360; // internal buffer width
const IH = 225; // internal buffer height
const BASE = 0.14; // threshold floor at the band centre (sorts the most)
const RANGE = 0.62; // how far the threshold rises away from the band
const BAND = 0.42; // band width as a fraction of the frame
const WOBBLE = 0.05; // sine wobble added to the threshold edge
const SPEED_A = 0.5; // band sweep speed, radians/s (primary)
const SPEED_B = 0.23; // secondary sweep for an irregular path
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const marker = document.querySelector('[data-marker]');
const readout = document.querySelector('[data-readout]');

const srcData = ctx.createImageData(IW, IH);
const outImg = ctx.createImageData(IW, IH);
const lum = new Float32Array(IW * IH);
const idx = new Int32Array(IH);
const tmpR = new Uint8ClampedArray(IH);
const tmpG = new Uint8ClampedArray(IH);
const tmpB = new Uint8ClampedArray(IH);

let sortedShare = 0;
let bandX = IW / 2;

function sortRun(x, count) {
  if (count < 2) return count;
  for (let k = 0; k < count; k++) {
    const p = (idx[k] * IW + x) * 4;
    tmpR[k] = outImg.data[p];
    tmpG[k] = outImg.data[p + 1];
    tmpB[k] = outImg.data[p + 2];
  }
  const view = idx.subarray(0, count);
  view.sort((a, b) => lum[a * IW + x] - lum[b * IW + x]);
  for (let k = 0; k < count; k++) {
    const p = (idx[k] * IW + x) * 4;
    outImg.data[p] = tmpR[k];
    outImg.data[p + 1] = tmpG[k];
    outImg.data[p + 2] = tmpB[k];
  }
  return count;
}

function frame(t) {
  const data = srcData.data;
  outImg.data.set(data);
  bandX = IW * (0.5 + 0.44 * Math.sin(t * SPEED_A) * Math.sin(t * SPEED_B + 1.3));
  let sorted = 0;
  for (let x = 0; x < IW; x++) {
    const d = Math.abs(x - bandX) / IW;
    const thr = Math.min(
      0.97,
      BASE + RANGE * (d / BAND) ** 1.6 + WOBBLE * Math.sin(x * 0.05 + t * 0.9)
    );
    let count = 0;
    for (let y = 0; y < IH; y++) {
      if (lum[y * IW + x] > thr) {
        idx[count++] = y;
      } else {
        sorted += sortRun(x, count);
        count = 0;
      }
    }
    sorted += sortRun(x, count);
  }
  sortedShare = sorted / (IW * IH);
  ctx.putImageData(outImg, 0, 0);
  marker.style.left = `${((bandX / IW) * 100).toFixed(1)}%`;
  readout.textContent = `band ${Math.round((bandX / IW) * 100)}% · floor ${BASE.toFixed(2)} · sorted ${Math.round(sortedShare * 100)}%`;
  requestAnimationFrame(frame);
}

function drawCover(context, image, w, h) {
  const s = Math.max(w / image.naturalWidth, h / image.naturalHeight);
  const dw = image.naturalWidth * s;
  const dh = image.naturalHeight * s;
  context.drawImage(image, (w - dw) / 2, (h - dh) / 2, dw, dh);
}

const plate = new Image();
plate.src = '/assets/abstract-02.jpg';
plate.onload = () => {
  drawCover(ctx, plate, IW, IH);
  const data = ctx.getImageData(0, 0, IW, IH);
  srcData.data.set(data.data);
  for (let i = 0; i < IW * IH; i++) {
    const p = i * 4;
    lum[i] = (0.2126 * data.data[p] + 0.7152 * data.data[p + 1] + 0.0722 * data.data[p + 2]) / 255;
  }
  requestAnimationFrame(frame);
};
