/**
 * Pixel sorting glitch on a 2D canvas.
 *
 * The source artwork is sampled once into a compact processing buffer. Each frame finds vertical
 * spans whose luminance falls inside a moving threshold window and reorders them with a zero-
 * allocation 256-bin counting sort, giving smooth vertical drip streaks at full frame rate.
 */

// --- Tunables ---------------------------------------------------------------------------------
const IMAGE_SRC = '/assets/depth-color.jpg';
const BUFFER_W = 420; // processing width (CSS scales to fill viewport)
const BUFFER_H = 262; // processing height
const THRESH_MIN = 28; // lowest luminance bound (0-255)
const THRESH_MAX = 232; // highest luminance bound (0-255)
const WAVE_SPEED = 0.85; // cycles per second for the sweeping threshold wave
const WAVE_FREQ = 2.6; // spatial frequency of the melt wave across columns
const MAX_SPAN = 148; // longest vertical run sorted in one pass
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d', { willReadFrequently: false });
const bandEl = document.querySelector('[data-band]');
const shareEl = document.querySelector('[data-share]');

canvas.width = BUFFER_W;
canvas.height = BUFFER_H;

const totalPixels = BUFFER_W * BUFFER_H;
const srcRgba = new Uint32Array(totalPixels);
const srcLuma = new Uint8Array(totalPixels);
const outImage = ctx.createImageData(BUFFER_W, BUFFER_H);
const outRgba = new Uint32Array(outImage.data.buffer);

// Preallocated counting-sort scratch buffers so the frame loop never allocates.
const counts = new Int32Array(256);
const offsets = new Int32Array(256);
const spanPixels = new Uint32Array(BUFFER_H);

let ready = false;
let pointerX = 0.58;
let pointerY = 0.45;
const startAt = performance.now();

function ingestImage(img) {
  const off = document.createElement('canvas');
  off.width = BUFFER_W;
  off.height = BUFFER_H;
  const octx = off.getContext('2d');
  const scale = Math.max(BUFFER_W / img.naturalWidth, BUFFER_H / img.naturalHeight);
  const drawW = img.naturalWidth * scale;
  const drawH = img.naturalHeight * scale;
  octx.drawImage(img, (BUFFER_W - drawW) * 0.5, (BUFFER_H - drawH) * 0.5, drawW, drawH);

  const raw = octx.getImageData(0, 0, BUFFER_W, BUFFER_H);
  const bytes = raw.data;
  const packed = new Uint32Array(bytes.buffer);
  for (let i = 0; i < totalPixels; i++) {
    srcRgba[i] = packed[i];
    const p = i * 4;
    srcLuma[i] = (bytes[p] * 77 + bytes[p + 1] * 150 + bytes[p + 2] * 29) >> 8;
  }
  ready = true;
  render(0.45);
}

function sortSpan(x, y0, y1, ascending) {
  const len = y1 - y0;
  if (len < 3) return;
  counts.fill(0);
  for (let y = y0; y < y1; y++) {
    counts[srcLuma[y * BUFFER_W + x]]++;
  }
  let acc = 0;
  if (ascending) {
    for (let b = 0; b < 256; b++) {
      offsets[b] = acc;
      acc += counts[b];
    }
  } else {
    for (let b = 255; b >= 0; b--) {
      offsets[b] = acc;
      acc += counts[b];
    }
  }
  for (let y = y0; y < y1; y++) {
    const idx = y * BUFFER_W + x;
    const pos = offsets[srcLuma[idx]]++;
    spanPixels[pos] = srcRgba[idx];
  }
  for (let i = 0; i < len; i++) {
    outRgba[(y0 + i) * BUFFER_W + x] = spanPixels[i];
  }
}

function render(t) {
  if (!ready) return;
  outRgba.set(srcRgba);

  const sweep = 0.5 + 0.5 * Math.sin(t * WAVE_SPEED * Math.PI * 2);
  const baseLow = Math.round(THRESH_MIN + sweep * 82 + (pointerY - 0.5) * 30);
  const baseHigh = Math.min(250, Math.round(baseLow + 68 + (1 - sweep) * (THRESH_MAX - THRESH_MIN - 90)));
  const waveCenter = ((t * 0.38) % 1.4) - 0.2;

  let sortedCount = 0;
  for (let x = 0; x < BUFFER_W; x++) {
    const nx = x / BUFFER_W;
    const wave = Math.sin(nx * Math.PI * WAVE_FREQ + t * 2.4) * 26;
    const dist = Math.abs(nx - waveCenter);
    const burst = Math.max(0, 1 - dist * 2.4);
    const pointerBoost = Math.max(0, 1 - Math.abs(nx - pointerX) * 3.2) * 20;

    const low = Math.max(8, baseLow - burst * 45 - pointerBoost + wave);
    const high = Math.min(252, baseHigh + burst * 38 + pointerBoost + wave);
    const spanLimit = Math.round(MAX_SPAN * (0.45 + 0.55 * Math.max(burst, 0.35 + 0.35 * Math.cos(nx * 5 - t * 1.9))));
    const ascending = (Math.floor(nx * 14 + t * 0.6) & 1) === 0;

    let y = 0;
    while (y < BUFFER_H) {
      const l = srcLuma[y * BUFFER_W + x];
      if (l >= low && l <= high) {
        const y0 = y;
        const limit = Math.min(BUFFER_H, y0 + spanLimit);
        y++;
        while (y < limit) {
          const ly = srcLuma[y * BUFFER_W + x];
          if (ly < low || ly > high) break;
          y++;
        }
        sortSpan(x, y0, y, ascending);
        sortedCount += y - y0;
      } else {
        y++;
      }
    }
  }

  ctx.putImageData(outImage, 0, 0);
  bandEl.textContent = `${String(Math.max(0, baseLow)).padStart(3, '0')}–${String(Math.min(255, baseHigh)).padStart(3, '0')}`;
  shareEl.textContent = `${String(Math.round((sortedCount / totalPixels) * 100)).padStart(2, '0')}%`;
}

window.addEventListener('pointermove', (event) => {
  pointerX = event.clientX / Math.max(1, window.innerWidth);
  pointerY = event.clientY / Math.max(1, window.innerHeight);
});

const img = new Image();
img.onload = () => ingestImage(img);
img.src = IMAGE_SRC;

function frame(now) {
  render((now - startAt) / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
