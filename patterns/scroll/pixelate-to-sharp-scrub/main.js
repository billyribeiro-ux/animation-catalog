/**
 * Pixelate-to-sharp scrub. A pinned gallery print is drawn to canvas as a mosaic whose block
 * size falls exponentially with scroll progress: 72px squares at the top of the page, single
 * pixels at the bottom. The block image is produced by downsampling the source into a tiny
 * offscreen canvas (one pixel per block) and scaling it back up with smoothing disabled, so
 * the blocks stay crisp. A faint grid over the chunky states makes the mosaic explicit.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const IMAGE_SRC = '/assets/abstract-03.jpg';
const MAX_CELL = 72; // block size in CSS px at scroll 0
const MIN_CELL = 1; // block size at full sharpness; 1 is true resolution
const GRID_ALPHA = 0.14; // strength of the mosaic grid lines over the chunkiest states
// ---------------------------------------------------------------------------------------------

const plate = document.querySelector('.plate');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const cellOut = document.querySelector('[data-cell]');
const resolvedOut = document.querySelector('[data-resolved]');
const gridOut = document.querySelector('[data-grid]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let width = 1;
let height = 1;
let image = null;
let progress = 0;

const small = document.createElement('canvas');
const smallCtx = small.getContext('2d');

const smoothstep = (t) => {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
};

function layout() {
  width = Math.max(2, plate.clientWidth);
  height = Math.max(2, plate.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function draw(at) {
  if (!image) return;
  const eased = smoothstep(at);
  const cell = Math.max(MIN_CELL, Math.round(MAX_CELL * Math.pow(MIN_CELL / MAX_CELL, eased)));
  const cols = Math.max(1, Math.ceil(width / cell));
  const rows = Math.max(1, Math.ceil(height / cell));

  // Downsample: one pixel per block, cover-fit so the crop matches the plate.
  small.width = cols;
  small.height = rows;
  smallCtx.imageSmoothingEnabled = true;
  const scale = Math.max(cols / image.width, rows / image.height);
  const dw = image.width * scale;
  const dh = image.height * scale;
  smallCtx.clearRect(0, 0, cols, rows);
  smallCtx.drawImage(image, (cols - dw) / 2, (rows - dh) / 2, dw, dh);

  // Upscale with smoothing off: each pixel becomes a hard-edged block.
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = '#f7f5ef';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(small, 0, 0, cols, rows, 0, 0, cols * cell, rows * cell);

  if (cell > 6) {
    ctx.strokeStyle = `rgba(23, 21, 15, ${GRID_ALPHA * Math.min(1, (cell - 6) / 40)})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = cell; x < width; x += cell) {
      ctx.moveTo(x + 0.5, 0);
      ctx.lineTo(x + 0.5, height);
    }
    for (let y = cell; y < height; y += cell) {
      ctx.moveTo(0, y + 0.5);
      ctx.lineTo(width, y + 0.5);
    }
    ctx.stroke();
  }

  cellOut.textContent = cell === 1 ? '1 px' : `${cell} px`;
  resolvedOut.textContent = String(Math.round(at * 100)).padStart(3, '0');
  gridOut.textContent = `${cols} × ${rows}`;
}

function update(to) {
  progress = to;
  draw(progress);
}

ScrollTrigger.create({
  trigger: '[data-track]',
  start: 'top top',
  end: 'bottom bottom',
  onUpdate(self) {
    update(self.progress);
  },
});

window.addEventListener('resize', () => {
  layout();
  draw(progress);
});

const img = new Image();
img.src = IMAGE_SRC;
img
  .decode()
  .then(() => {
    image = img;
    layout();
    draw(progress);
  })
  .catch(() => {});
