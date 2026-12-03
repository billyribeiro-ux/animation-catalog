/**
 * Contour edge to photo: runs a 3x3 Sobel edge-detection kernel once on a modest offscreen
 * canvas to produce a glowing neon contour map, then smoothly crossfades into the full-color
 * photograph as scroll progress advances from 0 to 1.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const IMAGE_SRC = '/assets/abstract-02.jpg';
const SCRUB = 0.9; // seconds the crossfade lags behind scroll
const PROCESS_WIDTH = 480; // Sobel computation width for fast startup
const EDGE_GAIN = 2.4; // Sobel gradient contrast multiplier
const EDGE_THRESHOLD = 18; // low-gradient noise cutoff (0..255)
const EDGE_RGB = [108, 224, 255]; // glowing contour tint
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const pctEl = document.querySelector('[data-pct]');
const modeEl = document.querySelector('[data-mode]');
const statusEl = document.querySelector('[data-status]');
const fillEl = document.querySelector('[data-fill]');

const PROCESS_HEIGHT = Math.round(PROCESS_WIDTH * (10 / 16));
const OUT_WIDTH = 720;
const OUT_HEIGHT = Math.round(OUT_WIDTH * (10 / 16));
canvas.width = OUT_WIDTH;
canvas.height = OUT_HEIGHT;

const photoCanvas = document.createElement('canvas');
photoCanvas.width = OUT_WIDTH;
photoCanvas.height = OUT_HEIGHT;

const edgeCanvas = document.createElement('canvas');
edgeCanvas.width = PROCESS_WIDTH;
edgeCanvas.height = PROCESS_HEIGHT;

const glowCanvas = document.createElement('canvas');
glowCanvas.width = PROCESS_WIDTH;
glowCanvas.height = PROCESS_HEIGHT;

let ready = false;
const state = { progress: 0 };

function buildSobelMaps(img) {
  // Full-resolution color plate buffer
  const pctx = photoCanvas.getContext('2d');
  pctx.drawImage(img, 0, 0, OUT_WIDTH, OUT_HEIGHT);

  // Downsampled grayscale buffer for fast 3x3 Sobel convolution
  const ectx = edgeCanvas.getContext('2d');
  ectx.drawImage(img, 0, 0, PROCESS_WIDTH, PROCESS_HEIGHT);
  const src = ectx.getImageData(0, 0, PROCESS_WIDTH, PROCESS_HEIGHT);
  const sdata = src.data;

  const w = PROCESS_WIDTH;
  const h = PROCESS_HEIGHT;
  const luma = new Float32Array(w * h);
  for (let i = 0, p = 0; i < luma.length; i++, p += 4) {
    luma[i] = sdata[p] * 0.299 + sdata[p + 1] * 0.587 + sdata[p + 2] * 0.114;
  }

  const out = ectx.createImageData(w, h);
  const dst = out.data;

  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const idx = y * w + x;
      const gx =
        -luma[idx - w - 1] +
        luma[idx - w + 1] -
        2 * luma[idx - 1] +
        2 * luma[idx + 1] -
        luma[idx + w - 1] +
        luma[idx + w + 1];
      const gy =
        -luma[idx - w - 1] -
        2 * luma[idx - w] -
        luma[idx - w + 1] +
        luma[idx + w - 1] +
        2 * luma[idx + w] +
        luma[idx + w + 1];

      const mag = Math.hypot(gx, gy);
      const norm = Math.max(0, Math.min(1, ((mag - EDGE_THRESHOLD) * EDGE_GAIN) / 255));
      const hot = Math.pow(norm, 1.15);
      const o = idx * 4;
      // Blend contour tint toward crisp white on strongest edges
      dst[o] = Math.round(EDGE_RGB[0] * hot + (255 - EDGE_RGB[0]) * hot * hot);
      dst[o + 1] = Math.round(EDGE_RGB[1] * hot + (255 - EDGE_RGB[1]) * hot * hot);
      dst[o + 2] = Math.round(EDGE_RGB[2] * hot + (255 - EDGE_RGB[2]) * hot * hot);
      dst[o + 3] = Math.round(hot * 255);
    }
  }
  ectx.putImageData(out, 0, 0);

  // Pre-blur a single glow pass once so runtime drawing stays super fast
  const gctx = glowCanvas.getContext('2d');
  gctx.clearRect(0, 0, w, h);
  gctx.filter = 'blur(3.5px)';
  gctx.drawImage(edgeCanvas, 0, 0);
  gctx.filter = 'none';

  ready = true;
}

function render(raw) {
  const p = Math.max(0, Math.min(1, raw));

  pctEl.textContent = `${String(Math.round(p * 100)).padStart(3, '0')}%`;
  fillEl.style.transform = `scaleX(${p.toFixed(4)})`;
  if (p < 0.25) {
    modeEl.textContent = 'SOBEL CONTOUR';
    statusEl.textContent = 'EDGE MAP';
  } else if (p < 0.85) {
    modeEl.textContent = 'HYBRID DEVELOP';
    statusEl.textContent = 'CONTOUR + COLOR';
  } else {
    modeEl.textContent = 'STUDIO PLATE';
    statusEl.textContent = 'FULL COLOR';
  }

  if (!ready) return;

  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#05070c';
  ctx.fillRect(0, 0, OUT_WIDTH, OUT_HEIGHT);

  // Smoothly crossfade the full-color photograph in
  const photoAlpha = Math.pow(p, 0.92);
  if (photoAlpha > 0.002) {
    ctx.globalAlpha = photoAlpha;
    ctx.drawImage(photoCanvas, 0, 0, OUT_WIDTH, OUT_HEIGHT);
  }

  // Keep glowing contour outlines luminous in the first half, then fade cleanly out
  const edgeAlpha = Math.max(0, Math.min(1, 1 - Math.pow(p, 1.35)));
  if (edgeAlpha > 0.002) {
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = edgeAlpha * 0.72;
    ctx.drawImage(glowCanvas, 0, 0, OUT_WIDTH, OUT_HEIGHT);
    ctx.globalAlpha = edgeAlpha;
    ctx.drawImage(edgeCanvas, 0, 0, OUT_WIDTH, OUT_HEIGHT);
  }

  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
}

const img = new Image();
img.onload = () => {
  buildSobelMaps(img);
  render(state.progress);
};
img.src = IMAGE_SRC;

gsap.set(fillEl, { scaleX: 0 });
render(0);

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
  0
);
