/**
 * Pixel Dither Bayer Resolve.
 *
 * Precomputes an ordered 8x8 Bayer threshold pass over a downsampled offscreen buffer of the
 * photograph, then blends each pixel from crisp two-ink halftone into full continuous-tone
 * photography along a smooth diagonal resolve wave scrubbed by ScrollTrigger.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const BUFFER_WIDTH = 360; // offscreen raster width for crisp pixel dither and fast rendering
const BUFFER_HEIGHT = 225; // offscreen raster height (16:10)
const DARK_INK = [20, 18, 16]; // RGB for dark duotone dot
const LIGHT_INK = [237, 226, 204]; // RGB for paper highlight dot
const WAVE_FEATHER = 0.34; // softness of the diagonal resolve front
const SCRUB = 0.55; // seconds the resolve lags behind scroll
// ---------------------------------------------------------------------------------------------

const BAYER_8 = [
  0, 32, 8, 40, 2, 34, 10, 42,
  48, 16, 56, 24, 50, 18, 58, 26,
  12, 44, 4, 36, 14, 46, 6, 38,
  60, 28, 52, 20, 62, 30, 54, 22,
  3, 35, 11, 43, 1, 33, 9, 41,
  51, 19, 59, 27, 49, 17, 57, 25,
  15, 47, 7, 39, 13, 45, 5, 37,
  63, 31, 55, 23, 61, 29, 53, 21,
].map((v) => (v + 0.5) / 64);

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d', { willReadFrequently: false });
const readoutEl = document.querySelector('[data-readout]');
const modeEl = document.querySelector('[data-mode]');
const toneEl = document.querySelector('[data-tone]');
const fillEl = document.querySelector('[data-fill]');

canvas.width = BUFFER_WIDTH;
canvas.height = BUFFER_HEIGHT;

const pixelCount = BUFFER_WIDTH * BUFFER_HEIGHT;
const outImage = ctx.createImageData(BUFFER_WIDTH, BUFFER_HEIGHT);
const outData = outImage.data;

let srcData = null;
let ditherMask = null;
let spatialField = null;
const state = { progress: 0 };

function prepareSource(img) {
  const off = document.createElement('canvas');
  off.width = BUFFER_WIDTH;
  off.height = BUFFER_HEIGHT;
  const octx = off.getContext('2d');

  // Cover-fit source image into buffer
  const scale = Math.max(BUFFER_WIDTH / img.naturalWidth, BUFFER_HEIGHT / img.naturalHeight);
  const drawW = img.naturalWidth * scale;
  const drawH = img.naturalHeight * scale;
  octx.drawImage(img, (BUFFER_WIDTH - drawW) * 0.5, (BUFFER_HEIGHT - drawH) * 0.5, drawW, drawH);

  srcData = octx.getImageData(0, 0, BUFFER_WIDTH, BUFFER_HEIGHT).data;
  ditherMask = new Uint8Array(pixelCount);
  spatialField = new Float32Array(pixelCount);

  for (let y = 0; y < BUFFER_HEIGHT; y++) {
    const by = (y & 7) << 3;
    const ny = y / BUFFER_HEIGHT;
    for (let x = 0; x < BUFFER_WIDTH; x++) {
      const idx = y * BUFFER_WIDTH + x;
      const o = idx * 4;
      const luma = (0.299 * srcData[o] + 0.587 * srcData[o + 1] + 0.114 * srcData[o + 2]) / 255;
      // Slightly increase contrast on luma so ordered Bayer pattern reads sharply
      const contrastLuma = Math.max(0, Math.min(1, (luma - 0.5) * 1.18 + 0.5));
      const threshold = BAYER_8[by | (x & 7)];
      ditherMask[idx] = contrastLuma > threshold ? 1 : 0;
      const nx = x / BUFFER_WIDTH;
      spatialField[idx] = nx * 0.68 + ny * 0.32;
    }
  }
  render(state.progress);
}

function render(p) {
  if (!srcData) return;

  // Sweep resolve across the diagonal field while lifting overall tonal blend
  const sweep = p * (1 + WAVE_FEATHER);
  const globalLift = p * p * 0.35;

  for (let i = 0; i < pixelCount; i++) {
    const o = i * 4;
    const local = Math.max(0, Math.min(1, (sweep - spatialField[i]) / WAVE_FEATHER));
    const smooth = local * local * (3 - 2 * local);
    const mix = Math.min(1, smooth * 0.85 + globalLift + (p > 0.96 ? (p - 0.96) / 0.04 : 0));

    const ink = ditherMask[i] ? LIGHT_INK : DARK_INK;
    outData[o] = ink[0] + (srcData[o] - ink[0]) * mix;
    outData[o + 1] = ink[1] + (srcData[o + 1] - ink[1]) * mix;
    outData[o + 2] = ink[2] + (srcData[o + 2] - ink[2]) * mix;
    outData[o + 3] = 255;
  }

  ctx.putImageData(outImage, 0, 0);
  canvas.style.imageRendering = p > 0.82 ? 'auto' : 'pixelated';

  readoutEl.textContent = `${String(Math.round(p * 100)).padStart(3, '0')}%`;
  modeEl.textContent = p < 0.25 ? 'BAYER 8×8' : p < 0.85 ? 'RESOLVING' : '24-BIT RGB';
  toneEl.textContent = p < 0.25 ? 'Duotone 2-bit' : p < 0.85 ? 'Hybrid Halftone' : 'Continuous Tone';
  gsap.set(fillEl, { scaleX: p });
}

const img = new Image();
img.src = '/assets/depth-color.jpg';
img.onload = () => prepareSource(img);
if (img.complete && img.naturalWidth) prepareSource(img);

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

timeline.to(
  state,
  {
    progress: 1,
    onUpdate: () => render(state.progress),
  },
  0,
);
