/**
 * Chromatic lens aberration.
 *
 * Splits the red and blue channels radially outward/inward from the frame center with a
 * quadratic edge falloff on a 2D canvas, keeping the optical center razor sharp.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const CANVAS_WIDTH = 480; // internal canvas width
const CANVAS_HEIGHT = 300; // internal canvas height
const MAX_SHIFT = 22; // maximum radial channel offset in pixels at the corners
const FALLOFF_POWER = 2.0; // radial falloff exponent (higher = sharper center)
const SCRUB = 0.6; // seconds the dispersion lags behind scroll
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const shiftOut = document.querySelector('[data-shift]');

canvas.width = CANVAS_WIDTH;
canvas.height = CANVAS_HEIGHT;

const output = ctx.createImageData(CANVAS_WIDTH, CANVAS_HEIGHT);
const outData = output.data;
let srcData = null;

const state = { progress: 0 };

function render(p) {
  const shift = p * MAX_SHIFT;
  shiftOut.textContent = `${shift.toFixed(1).padStart(4, '0')} PX`;
  if (!srcData) return;

  const cx = CANVAS_WIDTH * 0.5;
  const cy = CANVAS_HEIGHT * 0.5;
  const invMaxR = 1 / Math.hypot(cx, cy);

  for (let y = 0; y < CANVAS_HEIGHT; y++) {
    const dy = y - cy;
    const rowOff = y * CANVAS_WIDTH;
    for (let x = 0; x < CANVAS_WIDTH; x++) {
      const dx = x - cx;
      const r = Math.hypot(dx, dy);
      const normR = r * invMaxR;
      const disp = Math.pow(normR, FALLOFF_POWER) * shift;
      const ux = r > 0.001 ? dx / r : 0;
      const uy = r > 0.001 ? dy / r : 0;

      const rx = Math.max(0, Math.min(CANVAS_WIDTH - 1, Math.round(x + ux * disp)));
      const ry = Math.max(0, Math.min(CANVAS_HEIGHT - 1, Math.round(y + uy * disp)));
      const bx = Math.max(0, Math.min(CANVAS_WIDTH - 1, Math.round(x - ux * disp)));
      const by = Math.max(0, Math.min(CANVAS_HEIGHT - 1, Math.round(y - uy * disp)));

      const dIdx = (rowOff + x) * 4;
      const rIdx = (ry * CANVAS_WIDTH + rx) * 4;
      const bIdx = (by * CANVAS_WIDTH + bx) * 4;

      outData[dIdx] = srcData[rIdx];
      outData[dIdx + 1] = srcData[dIdx + 1];
      outData[dIdx + 2] = srcData[bIdx + 2];
      outData[dIdx + 3] = 255;
    }
  }

  ctx.putImageData(output, 0, 0);
}

const img = new Image();
img.src = '/assets/abstract-02.jpg';
img.onload = () => {
  ctx.drawImage(img, 0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  srcData = new Uint8ClampedArray(ctx.getImageData(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT).data);
  render(state.progress);
};

gsap.to(state, {
  progress: 1,
  ease: 'none',
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
  onUpdate: () => render(state.progress),
});
