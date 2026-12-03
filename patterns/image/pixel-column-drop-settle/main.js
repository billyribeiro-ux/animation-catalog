/**
 * Pixel column drop settle.
 *
 * A 2D canvas slices an image into vertical pixel columns, each starting at a deterministic
 * elevated height above its final resting position. ScrollTrigger scrubs a single progress
 * driver from 0 to 1 while columns descend at staggered beats and lock cleanly into the intact plate.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const COLUMN_COUNT = 64; // number of vertical pixel columns sliced across the canvas
const SCRUB = 0.7; // seconds the canvas settle lags behind scroll
const IMAGE_SRC = '/assets/abstract-07.jpg'; // source photograph rendered in vertical slices
const MAX_DROP_RATIO = 0.84; // maximum initial upward displacement as a fraction of canvas height
const STAGGER_WINDOW = 0.38; // fraction of scroll progress separating earliest and latest columns
// ---------------------------------------------------------------------------------------------

const shell = document.querySelector('[data-shell]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const readout = document.querySelector('[data-readout]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let width = 1;
let height = 1;
let loaded = false;

// Deterministic per-column offset and timing profile so the drop looks choreographed, not chaotic.
let seed = 4219;
const nextRand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const columns = Array.from({ length: COLUMN_COUNT }, (_, i) => {
  const u = i / (COLUMN_COUNT - 1);
  const wave = 0.5 + 0.5 * Math.sin(u * Math.PI * 3.4 - 0.6);
  const jitter = nextRand();
  return {
    dropRatio: 0.22 + (wave * 0.55 + jitter * 0.45) * (MAX_DROP_RATIO - 0.22),
    delay: (u * 0.55 + jitter * 0.45) * STAGGER_WINDOW,
  };
});

const state = { progress: 0 };
const img = new Image();
img.src = IMAGE_SRC;

function easeOutCubic(t) {
  const inv = 1 - t;
  return 1 - inv * inv * inv;
}

function draw() {
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = '#0e121a';
  ctx.fillRect(0, 0, width, height);

  // Subtle vertical scanline tracks visible in the uncovered portion above dropping columns.
  ctx.fillStyle = 'rgba(120, 216, 255, 0.05)';
  const stepX = width / COLUMN_COUNT;
  for (let i = 0; i < COLUMN_COUNT; i += 2) {
    ctx.fillRect(Math.floor(i * stepX), 0, 1, height);
  }

  if (!loaded) return;

  // Compute cover-fit crop rectangle in source image coordinates.
  const imgRatio = img.naturalWidth / img.naturalHeight;
  const viewRatio = width / height;
  let cropX = 0;
  let cropY = 0;
  let cropW = img.naturalWidth;
  let cropH = img.naturalHeight;
  if (imgRatio > viewRatio) {
    cropW = img.naturalHeight * viewRatio;
    cropX = (img.naturalWidth - cropW) * 0.5;
  } else {
    cropH = img.naturalWidth / viewRatio;
    cropY = (img.naturalHeight - cropH) * 0.5;
  }

  const p = state.progress;

  // At full lock, blit the intact image cleanly with zero subpixel seams.
  if (p >= 0.998) {
    ctx.drawImage(img, cropX, cropY, cropW, cropH, 0, 0, width, height);
    return;
  }

  const span = 1 - STAGGER_WINDOW;
  for (let i = 0; i < COLUMN_COUNT; i++) {
    const col = columns[i];
    const localT = Math.max(0, Math.min(1, (p - col.delay) / span));
    const settled = easeOutCubic(localT);

    const dx = Math.floor((i / COLUMN_COUNT) * width);
    const nextDx = Math.floor(((i + 1) / COLUMN_COUNT) * width);
    const dw = Math.max(1, nextDx - dx);

    const sx = cropX + (dx / width) * cropW;
    const sw = (dw / width) * cropW;

    const dy = -col.dropRatio * height * (1 - settled);

    ctx.drawImage(img, sx, cropY, sw, cropH, dx, dy, dw, height);

    // Leading edge cyan registration tick while a column is still descending.
    if (localT < 0.99) {
      const edgeY = dy + height;
      if (edgeY > 0 && edgeY < height) {
        ctx.fillStyle = 'rgba(120, 216, 255, 0.72)';
        ctx.fillRect(dx, Math.round(edgeY) - 2, dw, 2);
      }
    }
  }
}

function resize() {
  width = Math.max(1, shell.clientWidth);
  height = Math.max(1, shell.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  draw();
}

img.addEventListener('load', () => {
  loaded = true;
  draw();
});
if (img.complete && img.naturalWidth > 0) {
  loaded = true;
}

new ResizeObserver(resize).observe(shell);
resize();

gsap.to(state, {
  progress: 1,
  ease: 'none',
  onUpdate() {
    readout.textContent = `${String(Math.round(state.progress * 100)).padStart(3, '0')}%`;
    draw();
  },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});
