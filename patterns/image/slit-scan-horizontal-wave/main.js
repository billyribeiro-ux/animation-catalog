/**
 * Slit-scan horizontal wave.
 *
 * A 2D canvas slices the photograph into horizontal scan rows and shifts each row laterally by a
 * traveling sine wave whose phase advances and amplitude damps smoothly along a scrubbed
 * ScrollTrigger timeline until every row locks completely flat.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCAN_ROWS = 160; // number of horizontal slit-scan rows sliced across the canvas
const MAX_AMPLITUDE = 84; // peak horizontal wave displacement in px at scroll 0%
const WAVE_CYCLES = 2.6; // vertical sine wave periods visible across the frame height
const PHASE_TRAVEL = Math.PI * 2.5; // total traveling phase advance across scroll 0 -> 1
const SCRUB = 0.7; // seconds the wave settle lags behind scroll
const IMAGE_SRC = '/assets/abstract-04.jpg'; // crisp high-contrast plate for slit-scan rippling
// ---------------------------------------------------------------------------------------------

const shell = document.querySelector('[data-shell]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const ampEl = document.querySelector('[data-amp]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let width = 1;
let height = 1;
let loaded = false;

const state = { progress: 0 };
const img = new Image();
img.src = IMAGE_SRC;

function draw() {
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = '#0c0f15';
  ctx.fillRect(0, 0, width, height);

  if (!loaded) return;

  const p = state.progress;
  // Smoothly damp horizontal ripple amplitude down to zero at scroll 100%.
  const damping = Math.pow(1 - p, 1.35);
  const amp = MAX_AMPLITUDE * damping;
  const phase = p * PHASE_TRAVEL;

  ampEl.textContent = `${String(Math.round(amp)).padStart(3, '0')} PX`;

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

  // At full settle, blit the intact photograph cleanly with zero seams.
  if (amp < 0.35) {
    ctx.drawImage(img, cropX, cropY, cropW, cropH, 0, 0, width, height);
    return;
  }

  // Subtle horizontal reference lines visible along the dark scan margins.
  ctx.fillStyle = 'rgba(255, 98, 61, 0.08)';
  for (let y = 16; y < height; y += 32) {
    ctx.fillRect(0, y, width, 1);
  }

  // Inset the unshifted plate horizontally while rippling so both left and right wave contours read clearly.
  const insetX = Math.round(amp * 0.52);
  const drawW = width - insetX * 2;

  for (let row = 0; row < SCAN_ROWS; row++) {
    const u = row / SCAN_ROWS;
    const dy = Math.floor(u * height);
    const nextDy = Math.floor(((row + 1) / SCAN_ROWS) * height);
    const dh = Math.max(1, nextDy - dy);

    const sy = cropY + (dy / height) * cropH;
    const sh = (dh / height) * cropH;

    // Primary traveling sine wave + light secondary harmonic for organic analog scan motion.
    const primary = Math.sin(u * Math.PI * 2 * WAVE_CYCLES - phase);
    const harmonic = 0.28 * Math.sin(u * Math.PI * 2 * (WAVE_CYCLES * 2.15) + phase * 1.35);
    const shiftX = (primary + harmonic) * amp * 0.78;
    const dx = insetX + shiftX;

    ctx.drawImage(img, cropX, sy, cropW, sh, dx, dy, drawW, dh);

    // Crisp vermilion slit-scan edge indicator along every fourth displaced scan row.
    if (row % 4 === 0) {
      ctx.fillStyle = `rgba(255, 98, 61, ${(0.55 * damping).toFixed(3)})`;
      ctx.fillRect(Math.round(dx) - 3, dy, 2, dh);
      ctx.fillRect(Math.round(dx + drawW) + 1, dy, 2, dh);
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
  onUpdate: draw,
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});
