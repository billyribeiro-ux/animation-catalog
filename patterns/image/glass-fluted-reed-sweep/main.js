/**
 * Glass fluted reed sweep.
 *
 * A vertical fluted-glass overlay sweeps across a photograph on a 2D canvas, slicing the
 * covered region into cylindrical vertical ribs with refracted UV offsets and specular shading.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const CANVAS_WIDTH = 800; // internal canvas width
const CANVAS_HEIGHT = 500; // internal canvas height
const PANE_WIDTH = 0.44; // glass pane width as a fraction of the frame
const RIB_COUNT = 20; // number of vertical fluted ribs inside the pane
const REFRACT_PX = 26; // horizontal refraction shift in source pixels
const SCRUB = 0.6; // seconds the glass sweep lags behind scroll
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const posOut = document.querySelector('[data-pos]');

canvas.width = CANVAS_WIDTH;
canvas.height = CANVAS_HEIGHT;

const state = { progress: 0 };
let imgReady = false;

const img = new Image();
img.src = '/assets/abstract-07.jpg';

function render(p) {
  posOut.textContent = `${String(Math.round(p * 100)).padStart(2, '0')}%`;
  if (!imgReady) return;

  const iw = img.naturalWidth;
  const ih = img.naturalHeight;

  // Base crisp photograph
  ctx.drawImage(img, 0, 0, iw, ih, 0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  // Fluted glass pane bounds
  const paneW = CANVAS_WIDTH * PANE_WIDTH;
  const paneX = (CANVAS_WIDTH - paneW) * p;
  const ribW = paneW / RIB_COUNT;

  for (let i = 0; i < RIB_COUNT; i++) {
    const dx = paneX + i * ribW;
    const centerFrac = (dx + ribW * 0.5) / CANVAS_WIDTH;
    // Cylindrical lens refraction: shift sample horizontally and magnify slightly
    const srcCenter = centerFrac * iw + Math.sin((i / RIB_COUNT) * Math.PI * 2 + p * 6) * REFRACT_PX;
    const srcW = (ribW / CANVAS_WIDTH) * iw * 1.35;
    const sx = Math.max(0, Math.min(iw - srcW, srcCenter - srcW * 0.5));

    ctx.drawImage(img, sx, 0, srcW, ih, dx, 0, ribW + 0.5, CANVAS_HEIGHT);

    // Cylindrical rib highlight and shadow
    const grad = ctx.createLinearGradient(dx, 0, dx + ribW, 0);
    grad.addColorStop(0, 'rgba(0, 0, 0, 0.32)');
    grad.addColorStop(0.28, 'rgba(255, 255, 255, 0.22)');
    grad.addColorStop(0.52, 'rgba(255, 255, 255, 0.04)');
    grad.addColorStop(0.85, 'rgba(0, 0, 0, 0.16)');
    grad.addColorStop(1, 'rgba(255, 255, 255, 0.28)');
    ctx.fillStyle = grad;
    ctx.fillRect(dx, 0, ribW, CANVAS_HEIGHT);
  }

  // Crisp glass edge bevels
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(paneX + 0.75, 0.75, paneW - 1.5, CANVAS_HEIGHT - 1.5);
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
