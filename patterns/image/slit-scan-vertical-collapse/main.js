/**
 * Slit-scan vertical collapse on 2D canvas.
 *
 * The photograph is sliced into horizontal pixel bands. At scroll 0, each band stretches a
 * thin central sample horizontally across the canvas and fans slightly outward from the
 * center line. As scroll advances, bands contract smoothly inward from the center toward
 * the top and bottom edges until the full-resolution photograph locks into view.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.9; // seconds the slit-scan contraction lags behind scroll
const BAND_COUNT = 72; // number of horizontal scanline bands
const MIN_SLIT_RATIO = 0.025; // starting horizontal source slice fraction at scroll 0
const EDGE_DELAY = 0.42; // extra progress delay for top and bottom bands relative to center
const VERTICAL_SPREAD = 0.34; // outward vertical stretch factor before bands collapse inward
const IMAGE_SRC = '/assets/abstract-01.jpg';
// ---------------------------------------------------------------------------------------------

const frame = document.querySelector('[data-frame]');
const canvas = document.querySelector('[data-canvas]');
const readout = document.querySelector('[data-readout]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const state = { progress: 0 };
const img = new Image();
img.src = IMAGE_SRC;

let width = 1;
let height = 1;

function resize() {
  width = Math.max(1, frame.clientWidth);
  height = Math.max(1, frame.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  render();
}

function render() {
  ctx.fillStyle = '#141311';
  ctx.fillRect(0, 0, width, height);
  if (!img.complete || !img.naturalWidth) return;

  // Compute cover-fit source rectangle inside the natural image.
  const imgRatio = img.naturalWidth / img.naturalHeight;
  const boxRatio = width / height;
  let cropX = 0;
  let cropY = 0;
  let cropW = img.naturalWidth;
  let cropH = img.naturalHeight;
  if (imgRatio > boxRatio) {
    cropW = img.naturalHeight * boxRatio;
    cropX = (img.naturalWidth - cropW) * 0.5;
  } else {
    cropH = img.naturalWidth / boxRatio;
    cropY = (img.naturalHeight - cropH) * 0.5;
  }

  const p = Math.max(0, Math.min(1, state.progress));
  const bandH = height / BAND_COUNT;
  const srcBandH = cropH / BAND_COUNT;

  for (let i = 0; i < BAND_COUNT; i++) {
    const ny = (i + 0.5) / BAND_COUNT;
    const distFromCenter = Math.abs(ny - 0.5) * 2; // 0 at center, 1 at top/bottom edges
    const delay = distFromCenter * EDGE_DELAY;
    const local = Math.max(0, Math.min(1, (p - delay) / (1 - EDGE_DELAY)));
    const eased = local * local * (3 - 2 * local);

    // Horizontal slit stretches from a narrow column to the full cropped width.
    const slitRatio = MIN_SLIT_RATIO + (1 - MIN_SLIT_RATIO) * eased;
    const sw = cropW * slitRatio;
    // Slight wave shift along the slit sampling center while stretched.
    const waveShift = Math.sin(ny * Math.PI * 3 + p * 2.5) * 0.08 * (1 - eased);
    const sx = cropX + (cropW - sw) * Math.max(0, Math.min(1, 0.5 + waveShift));

    // Vertical row contracts smoothly from stretched outer displacement back to exact row.
    const spreadY = (ny - 0.5) * VERTICAL_SPREAD * (1 - eased) * height;
    const drawH = bandH * (1 + VERTICAL_SPREAD * (1 - eased)) + 0.8;
    const dy = i * bandH + spreadY - (drawH - bandH) * 0.5;
    const sy = cropY + i * srcBandH;

    ctx.drawImage(img, sx, sy, sw, srcBandH, 0, dy, width, drawH);
  }

  const pct = Math.round((MIN_SLIT_RATIO + (1 - MIN_SLIT_RATIO) * p) * 100);
  const label = p > 0.96 ? 'RESOLVED · FULL FRAME' : `SLIT APERTURE · ${String(pct).padStart(2, '0')}%`;
  readout.textContent = label;
}

img.addEventListener('load', render);
new ResizeObserver(resize).observe(frame);
resize();

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

timeline.to(state, { progress: 1, onUpdate: render }, 0);
