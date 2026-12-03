/**
 * Polar spiral unwrap.
 *
 * Performs an inverse polar swirl coordinate remap on a 2D canvas, unwinding a photograph
 * from a swirling spiral vortex back into its crisp rectilinear frame as the page scrolls.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const CANVAS_WIDTH = 360; // internal canvas width for fast per-pixel remap
const CANVAS_HEIGHT = 225; // internal canvas height
const MAX_TWIST = 5.6; // maximum spiral twist in radians at scroll 0
const FALLOFF_POWER = 1.45; // radial falloff exponent from center to corners
const SCRUB = 0.6; // seconds the unwrap lags behind scroll
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const twistOut = document.querySelector('[data-twist]');

canvas.width = CANVAS_WIDTH;
canvas.height = CANVAS_HEIGHT;

const output = ctx.createImageData(CANVAS_WIDTH, CANVAS_HEIGHT);
const outData = output.data;
let srcData = null;

const state = { progress: 0 };

function render(p) {
  const amount = 1 - p * p * (3 - 2 * p);
  const twist = amount * MAX_TWIST;
  twistOut.textContent = `${String(Math.round((twist * 180) / Math.PI)).padStart(3, '0')}°`;
  if (!srcData) return;

  const cx = CANVAS_WIDTH * 0.5;
  const cy = CANVAS_HEIGHT * 0.5;
  const maxR = Math.hypot(cx, cy);

  for (let y = 0; y < CANVAS_HEIGHT; y++) {
    const dy = y - cy;
    const rowOff = y * CANVAS_WIDTH;
    for (let x = 0; x < CANVAS_WIDTH; x++) {
      const dx = x - cx;
      const r = Math.hypot(dx, dy);
      const normR = r / maxR;
      const angle = Math.atan2(dy, dx) + twist * Math.pow(Math.max(0, 1 - normR), FALLOFF_POWER);

      const sx = Math.max(0, Math.min(CANVAS_WIDTH - 1, Math.round(cx + Math.cos(angle) * r)));
      const sy = Math.max(0, Math.min(CANVAS_HEIGHT - 1, Math.round(cy + Math.sin(angle) * r)));

      const sIdx = (sy * CANVAS_WIDTH + sx) * 4;
      const dIdx = (rowOff + x) * 4;
      outData[dIdx] = srcData[sIdx];
      outData[dIdx + 1] = srcData[sIdx + 1];
      outData[dIdx + 2] = srcData[sIdx + 2];
      outData[dIdx + 3] = 255;
    }
  }

  ctx.putImageData(output, 0, 0);
}

const img = new Image();
img.src = '/assets/abstract-08.jpg';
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
