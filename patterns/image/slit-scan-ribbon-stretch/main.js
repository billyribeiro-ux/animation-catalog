/**
 * Slit-scan ribbon stretch.
 *
 * Draws the resolved left portion of the image normally on a 2D canvas and stretches the
 * 1px vertical column at the slit position across the remainder of the frame.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const CANVAS_WIDTH = 960; // internal canvas width
const CANVAS_HEIGHT = 600; // internal canvas height
const START_SLIT = 0.12; // initial slit fraction at scroll 0
const END_SLIT = 1.0; // final slit fraction at scroll 1
const SLIT_WIDTH = 2; // source pixel column width sampled for the stretch
const SCRUB = 0.6; // seconds the slit lags behind scroll
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const slitOut = document.querySelector('[data-slit]');

canvas.width = CANVAS_WIDTH;
canvas.height = CANVAS_HEIGHT;

const state = { progress: 0 };
let imgReady = false;

const img = new Image();
img.src = '/assets/abstract-06.jpg';

function render(p) {
  const frac = START_SLIT + (END_SLIT - START_SLIT) * p;
  slitOut.textContent = `SLIT X · ${String(Math.round(frac * 100)).padStart(3, '0')}%`;
  if (!imgReady) return;

  const iw = img.naturalWidth;
  const ih = img.naturalHeight;
  const splitX = Math.max(1, Math.min(CANVAS_WIDTH, Math.round(frac * CANVAS_WIDTH)));
  const srcSplitX = Math.max(0, Math.min(iw - SLIT_WIDTH, Math.round(frac * iw)));

  ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  // Resolved left side
  if (splitX > 0 && srcSplitX > 0) {
    ctx.drawImage(img, 0, 0, srcSplitX, ih, 0, 0, splitX, CANVAS_HEIGHT);
  }

  // Stretched slit-scan ribbon on the right side
  const remW = CANVAS_WIDTH - splitX;
  if (remW > 0) {
    ctx.drawImage(img, srcSplitX, 0, SLIT_WIDTH, ih, splitX, 0, remW, CANVAS_HEIGHT);

    // Subtle aperture hairline at the slit boundary
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.fillRect(splitX - 1, 0, 2, CANVAS_HEIGHT);
  }
}

img.onload = () => {
  imgReady = true;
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
