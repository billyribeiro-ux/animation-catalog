/**
 * Zoom blur focus rack: composites radial zoom-blur passes on a 2D canvas that pull cleanly
 * from dramatic optical streaks into razor-sharp focus on scroll with a subtle scale settle.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const IMAGE_SRC = '/assets/abstract-08.jpg';
const SCRUB = 0.9; // seconds the focus rack lags behind scroll
const RADIAL_SAMPLES = 22; // concentric radial copies creating the optical zoom streak
const MAX_BLUR_SPAN = 0.42; // maximum radial scale spread at full zoom-blur
const START_SCALE = 1.14; // subtle extra magnification before focus locks
const CANVAS_WIDTH = 840; // internal canvas width for crisp rendering
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const badge = document.querySelector('[data-badge]');
const distEl = document.querySelector('[data-dist]');
const fillEl = document.querySelector('[data-fill]');

const CANVAS_HEIGHT = Math.round(CANVAS_WIDTH * (9 / 16));
canvas.width = CANVAS_WIDTH;
canvas.height = CANVAS_HEIGHT;

const sourceCanvas = document.createElement('canvas');
sourceCanvas.width = CANVAS_WIDTH;
sourceCanvas.height = CANVAS_HEIGHT;

let ready = false;
const state = { progress: 0 };

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

function prepareSource(img) {
  const sctx = sourceCanvas.getContext('2d');
  // Cover-fit source image into the 16:9 optical frame
  const imgAspect = img.naturalWidth / img.naturalHeight;
  const frameAspect = CANVAS_WIDTH / CANVAS_HEIGHT;
  let sx = 0;
  let sy = 0;
  let sw = img.naturalWidth;
  let sh = img.naturalHeight;
  if (imgAspect > frameAspect) {
    sw = img.naturalHeight * frameAspect;
    sx = (img.naturalWidth - sw) * 0.5;
  } else {
    sh = img.naturalWidth / frameAspect;
    sy = (img.naturalHeight - sh) * 0.5;
  }
  sctx.drawImage(img, sx, sy, sw, sh, 0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  ready = true;
}

function render(raw) {
  const p = Math.max(0, Math.min(1, raw));
  const settled = easeOutCubic(p);
  const blurAmount = Math.pow(1 - p, 1.35);
  const baseScale = START_SCALE + (1 - START_SCALE) * settled;

  fillEl.style.transform = `scaleX(${p.toFixed(4)})`;
  const blurPct = Math.round(blurAmount * 100);
  badge.textContent = blurPct <= 2 ? 'FOCUS LOCKED' : `ZOOM BLUR ${String(blurPct).padStart(3, '0')}%`;
  const focusM = 1.2 + (1 - p) * 6.8;
  distEl.textContent = p > 0.96 ? 'LOCK' : `${focusM.toFixed(1)}M`;

  if (!ready) return;

  ctx.globalAlpha = 1;
  ctx.fillStyle = '#050608';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  const cx = CANVAS_WIDTH * 0.5;
  const cy = CANVAS_HEIGHT * 0.5;

  if (blurAmount < 0.015) {
    const w = CANVAS_WIDTH * baseScale;
    const h = CANVAS_HEIGHT * baseScale;
    ctx.drawImage(sourceCanvas, cx - w * 0.5, cy - h * 0.5, w, h);
    return;
  }

  // Draw base layer opaque first so edges never darken
  const minW = CANVAS_WIDTH * baseScale;
  const minH = CANVAS_HEIGHT * baseScale;
  ctx.drawImage(sourceCanvas, cx - minW * 0.5, cy - minH * 0.5, minW, minH);

  // Layer progressively expanded radial samples with decreasing alpha for smooth zoom streaks
  const span = blurAmount * MAX_BLUR_SPAN;
  for (let i = 1; i < RADIAL_SAMPLES; i++) {
    const t = i / (RADIAL_SAMPLES - 1);
    const s = baseScale * (1 + t * span);
    const w = CANVAS_WIDTH * s;
    const h = CANVAS_HEIGHT * s;
    // Uniform-energy progressive accumulation yields clean optical streaking
    ctx.globalAlpha = 1 / (i + 1.15);
    ctx.drawImage(sourceCanvas, cx - w * 0.5, cy - h * 0.5, w, h);
  }
  ctx.globalAlpha = 1;
}

const img = new Image();
img.onload = () => {
  prepareSource(img);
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
