/**
 * Cyanotype blueprint develop.
 *
 * Precomputes per-pixel luminance from the source photograph onto a 2D canvas and scrubs
 * a chemical development curve from pale unexposed sensitizer wash to deep Prussian blue.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const CANVAS_WIDTH = 480; // internal canvas width for fast pixel remapping
const CANVAS_HEIGHT = 300; // internal canvas height
const MAX_MINUTES = 14; // simulated UV exposure duration in minutes
const CONTRAST = 1.65; // final Prussian blue tonal contrast
const SCRUB = 0.6; // seconds the development lags behind scroll
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const exposureOut = document.querySelector('[data-exposure]');
const stageOut = document.querySelector('[data-stage]');
const fillBar = document.querySelector('[data-fill]');

canvas.width = CANVAS_WIDTH;
canvas.height = CANVAS_HEIGHT;

const pixelCount = CANVAS_WIDTH * CANVAS_HEIGHT;
const luma = new Float32Array(pixelCount);
const grain = new Float32Array(pixelCount);
const output = ctx.createImageData(CANVAS_WIDTH, CANVAS_HEIGHT);
const outData = output.data;

let seed = 42;
for (let i = 0; i < pixelCount; i++) {
  seed = (seed * 16807) % 2147483647;
  grain[i] = (seed / 2147483647 - 0.5) * 0.14;
}

let ready = false;
const state = { progress: 0 };

function render(p) {
  exposureOut.textContent = `${(p * MAX_MINUTES).toFixed(1).padStart(4, '0')} MIN`;
  stageOut.textContent = p < 0.25 ? 'UNEXPOSED WASH' : p < 0.75 ? 'OXIDIZING BATH' : 'PRUSSIAN FIXED';
  fillBar.style.transform = `scaleX(${p})`;
  if (!ready) return;

  const strength = p * p * (3 - 2 * p);
  const contrast = 0.45 + strength * CONTRAST;

  for (let i = 0; i < pixelCount; i++) {
    const baseLuma = luma[i];
    // Shadows develop earlier and deeper than highlights.
    const density = Math.max(0, Math.min(1, (1 - baseLuma) * contrast + grain[i] * (1 - strength * 0.5)));
    const dev = Math.max(0, Math.min(1, density * (0.14 + strength * 1.15)));

    // Paper highlight (#e8f0f4) -> cyan midtone (#1e689f) -> deep Prussian (#061c3d)
    const r = 232 * (1 - dev) + (dev < 0.55 ? 26 * dev : 6 * dev);
    const g = 240 * (1 - dev * 0.88) + 22 * (1 - Math.abs(dev - 0.45));
    const b = 244 * (1 - dev * 0.68) + 38 * Math.sin(dev * Math.PI);

    const idx = i * 4;
    outData[idx] = Math.max(0, Math.min(255, r));
    outData[idx + 1] = Math.max(0, Math.min(255, g));
    outData[idx + 2] = Math.max(0, Math.min(255, b));
    outData[idx + 3] = 255;
  }

  ctx.putImageData(output, 0, 0);
}

const img = new Image();
img.src = '/assets/depth-color.jpg';
img.onload = () => {
  ctx.drawImage(img, 0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  const src = ctx.getImageData(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT).data;
  for (let i = 0; i < pixelCount; i++) {
    const idx = i * 4;
    luma[i] = (0.299 * src[idx] + 0.587 * src[idx + 1] + 0.114 * src[idx + 2]) / 255;
  }
  ready = true;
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
