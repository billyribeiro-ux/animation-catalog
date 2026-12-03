/**
 * Radial ripple refract: concentric water-like refractive ripples expand outward from the
 * center across a 2D canvas-rendered photograph via precomputed radial displacement maps.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BUF_W = 440; // processing buffer width (upscaled cleanly by CSS)
const BUF_H = 264; // processing buffer height
const RING_COUNT = 3; // simultaneous concentric wave fronts
const SPEED = 0.16; // radial expansion cycles per second
const AMPLITUDE = 15.5; // maximum radial refraction displacement in buffer pixels
const RING_WIDTH = 34; // Gaussian envelope thickness of each wave packet
const FREQ = 0.28; // spatial angular frequency inside each packet
const CAUSTIC = 34; // specular brightness shift on wave slopes
const WARMUP = 1.25; // seconds elapsed on first frame so rings are already mid-plate
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const radiusEl = document.querySelector('[data-radius]');
const originEl = document.querySelector('[data-origin]');
const ctx = canvas.getContext('2d', { willReadFrequently: false });

canvas.width = BUF_W;
canvas.height = BUF_H;

const pixelCount = BUF_W * BUF_H;
const distMap = new Float32Array(pixelCount);
const dirXMap = new Float32Array(pixelCount);
const dirYMap = new Float32Array(pixelCount);
const maxR = Math.hypot(BUF_W * 0.58, BUF_H * 0.58);

let originX = 0.5;
let originY = 0.5;
let srcBytes = null;
const dstImage = ctx.createImageData(BUF_W, BUF_H);
const dstBytes = dstImage.data;

function rebuildRadialField() {
  const cx = originX * BUF_W;
  const cy = originY * BUF_H;
  for (let y = 0; y < BUF_H; y++) {
    const dy = y - cy;
    const row = y * BUF_W;
    for (let x = 0; x < BUF_W; x++) {
      const dx = x - cx;
      const d = Math.hypot(dx, dy);
      const idx = row + x;
      distMap[idx] = d;
      if (d > 0.001) {
        dirXMap[idx] = dx / d;
        dirYMap[idx] = dy / d;
      } else {
        dirXMap[idx] = 0;
        dirYMap[idx] = 0;
      }
    }
  }
  originEl.textContent = `${Math.round(originX * 100)}% · ${Math.round(originY * 100)}%`;
}

rebuildRadialField();

const rings = new Float32Array(RING_COUNT);
const ringFade = new Float32Array(RING_COUNT);
const invW2 = 1 / (RING_WIDTH * RING_WIDTH);

function render(seconds) {
  if (!srcBytes) return;
  const t = seconds + WARMUP;
  for (let k = 0; k < RING_COUNT; k++) {
    const phase = (t * SPEED + k / RING_COUNT) % 1;
    rings[k] = phase * maxR;
    // Fade in gently at the epicenter and attenuate softly near the outer perimeter.
    ringFade[k] = Math.sin(phase * Math.PI) * (1 - phase * 0.28);
  }
  radiusEl.textContent = `${String(Math.round(rings[0] * 2.4)).padStart(3, '0')}px`;

  const src = srcBytes;
  const dst = dstBytes;
  const wMax = BUF_W - 1;
  const hMax = BUF_H - 1;

  for (let y = 0; y < BUF_H; y++) {
    const row = y * BUF_W;
    for (let x = 0; x < BUF_W; x++) {
      const idx = row + x;
      const d = distMap[idx];
      let disp = 0;
      let sheen = 0;
      for (let k = 0; k < RING_COUNT; k++) {
        const delta = d - rings[k];
        const env = Math.exp(-(delta * delta) * invW2) * ringFade[k];
        if (env > 0.008) {
          const phaseArg = delta * FREQ;
          disp += Math.sin(phaseArg) * env;
          sheen += Math.cos(phaseArg) * env;
        }
      }
      let sx = (x + dirXMap[idx] * disp * AMPLITUDE) | 0;
      let sy = (y + dirYMap[idx] * disp * AMPLITUDE) | 0;
      if (sx < 0) sx = 0;
      else if (sx > wMax) sx = wMax;
      if (sy < 0) sy = 0;
      else if (sy > hMax) sy = hMax;

      const si = (sy * BUF_W + sx) << 2;
      const di = idx << 2;
      const lift = sheen * CAUSTIC;
      const r = src[si] + lift;
      const g = src[si + 1] + lift * 1.06;
      const b = src[si + 2] + lift * 1.18;
      dst[di] = r < 0 ? 0 : r > 255 ? 255 : r;
      dst[di + 1] = g < 0 ? 0 : g > 255 ? 255 : g;
      dst[di + 2] = b < 0 ? 0 : b > 255 ? 255 : b;
      dst[di + 3] = 255;
    }
  }
  ctx.putImageData(dstImage, 0, 0);
}

const source = new Image();
source.src = '/assets/depth-color.jpg';
source.onload = () => {
  const off = document.createElement('canvas');
  off.width = BUF_W;
  off.height = BUF_H;
  const octx = off.getContext('2d');
  const ir = source.naturalWidth / source.naturalHeight;
  const cr = BUF_W / BUF_H;
  let dw = BUF_W;
  let dh = BUF_H;
  let dx = 0;
  let dy = 0;
  if (ir > cr) {
    dw = BUF_H * ir;
    dx = (BUF_W - dw) * 0.5;
  } else {
    dh = BUF_W / ir;
    dy = (BUF_H - dh) * 0.5;
  }
  octx.drawImage(source, dx, dy, dw, dh);
  srcBytes = octx.getImageData(0, 0, BUF_W, BUF_H).data;
  render(0);
};

stage.addEventListener('pointerdown', (event) => {
  const rect = stage.getBoundingClientRect();
  originX = Math.max(0.12, Math.min(0.88, (event.clientX - rect.left) / rect.width));
  originY = Math.max(0.12, Math.min(0.88, (event.clientY - rect.top) / rect.height));
  rebuildRadialField();
});

const startTime = performance.now();
function frame(now) {
  render((now - startTime) / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
