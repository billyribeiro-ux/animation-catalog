/**
 * Pixel block deblur: draws a photograph through an offscreen nearest-neighbor mosaic pass
 * on a 2D canvas, stepping smoothly from 32px blocks down to full 1:1 resolution on scroll.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const CANVAS_W = 800; // display buffer width in pixels
const CANVAS_H = 500; // display buffer height in pixels
const MAX_BLOCK = 32; // starting coarse mosaic block size in pixels
const STEPS = [32, 24, 18, 14, 10, 8, 6, 4, 2, 1]; // stepped resolution ladder
const SCRUB = 0.7; // seconds the resolution ladder lags behind scroll
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const blockEl = document.querySelector('[data-block]');
const clarityEl = document.querySelector('[data-clarity]');
const gridEl = document.querySelector('[data-grid]');

canvas.width = CANVAS_W;
canvas.height = CANVAS_H;

const fullCanvas = document.createElement('canvas');
fullCanvas.width = CANVAS_W;
fullCanvas.height = CANVAS_H;
const fullCtx = fullCanvas.getContext('2d');

const tinyCanvas = document.createElement('canvas');
const tinyCtx = tinyCanvas.getContext('2d');

let ready = false;
const state = { progress: 0 };

function render(progress) {
  const idx = Math.min(STEPS.length - 1, Math.max(0, Math.round(progress * (STEPS.length - 1))));
  const block = Math.min(MAX_BLOCK, STEPS[idx]);
  const cols = Math.max(1, Math.round(CANVAS_W / block));
  const rows = Math.max(1, Math.round(CANVAS_H / block));

  blockEl.textContent = block === 1 ? '01px' : `${String(block).padStart(2, '0')}px`;
  clarityEl.textContent = `${String(Math.round(progress * 100)).padStart(2, '0')}%`;
  gridEl.textContent = `${cols} × ${rows}`;

  if (!ready) return;

  if (block <= 1) {
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(fullCanvas, 0, 0, CANVAS_W, CANVAS_H);
    return;
  }

  tinyCanvas.width = cols;
  tinyCanvas.height = rows;
  tinyCtx.imageSmoothingEnabled = true;
  tinyCtx.drawImage(fullCanvas, 0, 0, cols, rows);

  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(tinyCanvas, 0, 0, cols, rows, 0, 0, CANVAS_W, CANVAS_H);
}

const source = new Image();
source.src = '/assets/abstract-07.jpg';
source.onload = () => {
  const ir = source.naturalWidth / source.naturalHeight;
  const cr = CANVAS_W / CANVAS_H;
  let dw = CANVAS_W;
  let dh = CANVAS_H;
  let dx = 0;
  let dy = 0;
  if (ir > cr) {
    dw = CANVAS_H * ir;
    dx = (CANVAS_W - dw) * 0.5;
  } else {
    dh = CANVAS_W / ir;
    dy = (CANVAS_H - dh) * 0.5;
  }
  fullCtx.drawImage(source, dx, dy, dw, dh);
  ready = true;
  render(state.progress);
};

render(0);

const timeline = gsap.timeline({
  defaults: { duration: 1 },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

timeline.to(state, {
  progress: 1,
  duration: 1,
  ease: 'none',
  onUpdate: () => render(state.progress),
}, 0);
