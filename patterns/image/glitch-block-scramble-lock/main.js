/**
 * Glitch block scramble lock.
 *
 * Selected rectangular tiles of the photograph start swapped into neighbor slots with subtle
 * RGB edge tinting, then glide and lock into exact registration as scroll advances.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 4;
const ROWS = 3;
const RGB_SHIFT = 10; // max horizontal px for subtle chromatic edge tint
const SCRUB = 0.7;
const IMAGE_SRC = '/assets/abstract-06.jpg';
// ---------------------------------------------------------------------------------------------

const box = document.querySelector('[data-box]');
const canvas = document.querySelector('[data-canvas]');
const stateOut = document.querySelector('[data-state]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
const state = { progress: 0 };

// Pairs of tile indices that start swapped; other tiles stay anchored.
const SWAPS = [
  [1, 5],
  [2, 7],
  [4, 9],
  [6, 10],
];
const swapMap = new Map();
SWAPS.forEach(([a, b]) => {
  swapMap.set(a, b);
  swapMap.set(b, a);
});

const img = new Image();
img.src = IMAGE_SRC;
img.onload = render;

function resize() {
  width = Math.max(1, box.clientWidth);
  height = Math.max(1, box.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  render();
}

function render() {
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = '#07080b';
  ctx.fillRect(0, 0, width, height);
  if (!img.complete || !img.naturalWidth) return;

  // Cover-fit source rect
  const imgAspect = img.naturalWidth / img.naturalHeight;
  const boxAspect = width / height;
  let sx0 = 0;
  let sy0 = 0;
  let sw0 = img.naturalWidth;
  let sh0 = img.naturalHeight;
  if (imgAspect > boxAspect) {
    sw0 = img.naturalHeight * boxAspect;
    sx0 = (img.naturalWidth - sw0) / 2;
  } else {
    sh0 = img.naturalWidth / boxAspect;
    sy0 = (img.naturalHeight - sh0) / 2;
  }

  const p = state.progress;
  const tileW = width / COLS;
  const tileH = height / ROWS;
  const srcTileW = sw0 / COLS;
  const srcTileH = sh0 / ROWS;
  const shift = (1 - p) * RGB_SHIFT;

  // Draw anchored tiles first, then swapped tiles on top
  for (let pass = 0; pass < 2; pass++) {
    for (let idx = 0; idx < COLS * ROWS; idx++) {
      const isSwapped = swapMap.has(idx);
      if ((pass === 0 && isSwapped) || (pass === 1 && !isSwapped)) continue;

      const homeCol = idx % COLS;
      const homeRow = Math.floor(idx / COLS);
      const fromIdx = isSwapped ? swapMap.get(idx) : idx;
      const fromCol = fromIdx % COLS;
      const fromRow = Math.floor(fromIdx / COLS);

      const ease = p * p * (3 - 2 * p);
      const x = (fromCol + (homeCol - fromCol) * ease) * tileW;
      const y = (fromRow + (homeRow - fromRow) * ease) * tileH;
      const sx = sx0 + homeCol * srcTileW;
      const sy = sy0 + homeRow * srcTileH;

      ctx.drawImage(img, sx, sy, srcTileW, srcTileH, x, y, tileW + 0.5, tileH + 0.5);

      if (isSwapped && shift > 0.35) {
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        ctx.fillStyle = `rgba(255, 64, 96, ${(1 - p) * 0.28})`;
        ctx.fillRect(x - shift, y, shift, tileH);
        ctx.fillStyle = `rgba(64, 224, 255, ${(1 - p) * 0.28})`;
        ctx.fillRect(x + tileW, y, shift, tileH);
        ctx.restore();

        ctx.strokeStyle = `rgba(255, 255, 255, ${(1 - p) * 0.35})`;
        ctx.lineWidth = 1;
        ctx.strokeRect(x + 0.5, y + 0.5, tileW - 1, tileH - 1);
      }
    }
  }

  stateOut.textContent = p >= 0.99 ? 'LOCKED' : `OFFSET ${Math.round((1 - p) * 100)}%`;
}

new ResizeObserver(resize).observe(box);
resize();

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
