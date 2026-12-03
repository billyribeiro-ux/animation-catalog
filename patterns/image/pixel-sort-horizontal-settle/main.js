/**
 * Horizontal pixel-sort settle on 2D canvas.
 *
 * Precomputes each scanline's luminance-sorted pixel order once on image load, then blends
 * each pixel's horizontal position between its sorted column and its true column on scroll.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.75; // seconds the settle lags behind the scroll
const WORK_W = 400; // internal canvas width (scaled up by CSS)
const WORK_H = 250; // internal canvas height
const IMAGE_SRC = '/assets/abstract-03.jpg';
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const sortOut = document.querySelector('[data-sort]');
const ctx = canvas.getContext('2d');
canvas.width = WORK_W;
canvas.height = WORK_H;

const state = { progress: 0 };
let origData = null;
let sortedIdx = null;
let outImg = null;

const img = new Image();
img.src = IMAGE_SRC;
img.onload = () => {
  ctx.drawImage(img, 0, 0, WORK_W, WORK_H);
  const src = ctx.getImageData(0, 0, WORK_W, WORK_H);
  origData = new Uint8ClampedArray(src.data);
  sortedIdx = new Uint16Array(WORK_W * WORK_H);
  outImg = ctx.createImageData(WORK_W, WORK_H);

  // Sort each row's column indices by luminance
  const rowCols = new Uint16Array(WORK_W);
  const rowLuma = new Float32Array(WORK_W);
  for (let y = 0; y < WORK_H; y++) {
    const rowBase = y * WORK_W;
    for (let x = 0; x < WORK_W; x++) {
      const p = (rowBase + x) * 4;
      rowCols[x] = x;
      rowLuma[x] = origData[p] * 0.299 + origData[p + 1] * 0.587 + origData[p + 2] * 0.114;
    }
    const order = Array.from(rowCols).sort((a, b) => rowLuma[a] - rowLuma[b]);
    for (let x = 0; x < WORK_W; x++) {
      sortedIdx[rowBase + x] = order[x];
    }
  }
  render();
};

function render() {
  if (!origData || !sortedIdx || !outImg) return;
  const out = outImg.data;
  const t = state.progress;
  const ease = t * t * (3 - 2 * t);

  for (let y = 0; y < WORK_H; y++) {
    const rowBase = y * WORK_W;
    // Slight per-row wave so scanlines settle organically
    const rowT = Math.max(0, Math.min(1, ease * 1.18 - (y / WORK_H) * 0.18));
    for (let x = 0; x < WORK_W; x++) {
      const sortedX = sortedIdx[rowBase + x];
      const srcX = Math.round(sortedX + (x - sortedX) * rowT);
      const sp = (rowBase + srcX) * 4;
      const dp = (rowBase + x) * 4;
      out[dp] = origData[sp];
      out[dp + 1] = origData[sp + 1];
      out[dp + 2] = origData[sp + 2];
      out[dp + 3] = 255;
    }
  }

  ctx.putImageData(outImg, 0, 0);
  sortOut.textContent = `${Math.round((1 - t) * 100)}%`;
}

gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
}).to(state, {
  progress: 1,
  duration: 1,
  ease: 'none',
  onUpdate: render,
});
