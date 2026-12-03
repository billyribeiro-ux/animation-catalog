/**
 * Canvas halftone dot rendering that pulses dot size rhythmically
 * before tightening into a crisp continuous photograph on scroll.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 52; // horizontal dot count
const ROWS = 32; // vertical dot count
const PULSE_FREQ = 2.2; // breathing frequency in rad/s
const PULSE_AMP = 0.22; // fractional dot-radius modulation
const SCRUB = 0.7; // seconds the transition lags behind scroll
// ---------------------------------------------------------------------------------------------

const frame = document.querySelector('[data-frame]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const modeEl = document.querySelector('[data-mode]');
const lpiEl = document.querySelector('[data-lpi]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let width = 800;
let height = 500;

// Offscreen sample grid matching COLS x ROWS for fast luminance/color lookup.
const sampleCanvas = document.createElement('canvas');
sampleCanvas.width = COLS;
sampleCanvas.height = ROWS;
const sampleCtx = sampleCanvas.getContext('2d', { willReadFrequently: true });
let samples = null;

const img = new Image();
img.src = '/assets/abstract-01.jpg';

const state = { progress: 0 };

function buildSamples() {
  if (!img.complete || !img.naturalWidth) return;
  sampleCtx.drawImage(img, 0, 0, COLS, ROWS);
  const data = sampleCtx.getImageData(0, 0, COLS, ROWS).data;
  samples = new Array(COLS * ROWS);
  for (let i = 0; i < COLS * ROWS; i++) {
    const r = data[i * 4];
    const g = data[i * 4 + 1];
    const b = data[i * 4 + 2];
    const luma = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    samples[i] = { r, g, b, luma };
  }
}

function resize() {
  const rect = frame.getBoundingClientRect();
  width = Math.max(1, rect.width);
  height = Math.max(1, rect.height);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function render(now) {
  const t = now / 1000;
  const p = state.progress;

  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = '#ebe6db';
  ctx.fillRect(0, 0, width, height);

  if (!samples) return;

  // Continuous image fades in during the second half of the scroll.
  const photoAlpha = Math.max(0, Math.min(1, (p - 0.55) / 0.42));
  if (photoAlpha > 0 && img.complete) {
    ctx.save();
    ctx.globalAlpha = photoAlpha;
    ctx.drawImage(img, 0, 0, width, height);
    ctx.restore();
  }

  // Halftone dot layer fades out as the continuous image locks in.
  const dotAlpha = Math.max(0, Math.min(1, 1 - (p - 0.68) / 0.3));
  if (dotAlpha > 0.01) {
    const cellW = width / COLS;
    const cellH = height / ROWS;
    const maxR = Math.min(cellW, cellH) * 0.54;
    const tighten = 0.62 + 0.48 * p;

    ctx.save();
    ctx.globalAlpha = dotAlpha;
    for (let row = 0; row < ROWS; row++) {
      for (let col = 0; col < COLS; col++) {
        const s = samples[row * COLS + col];
        const wave = Math.sin(t * PULSE_FREQ + col * 0.18 + row * 0.14);
        const breathe = 1 + wave * PULSE_AMP * (1 - p * 0.85);
        const radius = Math.max(0.8, (1 - s.luma * 0.72) * maxR * tighten * breathe);
        const cx = (col + 0.5) * cellW;
        const cy = (row + 0.5) * cellH;
        ctx.fillStyle = `rgb(${s.r}, ${s.g}, ${s.b})`;
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  modeEl.textContent = p > 0.82 ? 'CONTINUOUS TONE' : p > 0.35 ? 'TIGHTENING SCREEN' : 'HALFTONE SCREEN';
  lpiEl.textContent = `${String(Math.round(p * 100)).padStart(2, '0')}%`;
}

gsap.to(state, {
  progress: 1,
  ease: 'none',
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

img.onload = () => {
  buildSamples();
  resize();
  render(0);
};
if (img.complete && img.naturalWidth) {
  buildSamples();
}

window.addEventListener('resize', resize);
resize();

function loop(now) {
  render(now);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
