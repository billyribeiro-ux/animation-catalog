/**
 * Duotone halftone crossfade on 2D canvas.
 *
 * Samples both photographs onto a coarse grid once on load. As scroll moves from 0 to 1,
 * the blend passes through a strong duotone halftone dot screen at 0.5 before resolving
 * cleanly into the second photograph.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.75; // seconds the crossfade lags behind the scroll
const CELL = 16; // halftone dot grid spacing in px
const PAPER_COLOR = '#f3ede2';
const INK_COLOR = '#1d2d50';
const ACCENT_COLOR = '#c94a28';
const SRC_A = '/assets/abstract-05.jpg';
const SRC_B = '/assets/abstract-01.jpg';
// ---------------------------------------------------------------------------------------------

const frame = document.querySelector('[data-frame]');
const canvas = document.querySelector('[data-canvas]');
const phaseOut = document.querySelector('[data-phase]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 640;
let height = 400;
const state = { progress: 0 };

const imgA = new Image();
const imgB = new Image();
let lumaA = null;
let lumaB = null;
let cols = 0;
let rows = 0;

function sampleLuma(img) {
  const off = document.createElement('canvas');
  off.width = cols;
  off.height = rows;
  const octx = off.getContext('2d');
  octx.drawImage(img, 0, 0, cols, rows);
  const data = octx.getImageData(0, 0, cols, rows).data;
  const out = new Float32Array(cols * rows);
  for (let i = 0; i < out.length; i++) {
    const p = i * 4;
    out[i] = (data[p] * 0.299 + data[p + 1] * 0.587 + data[p + 2] * 0.114) / 255;
  }
  return out;
}

function rebuildSamples() {
  cols = Math.max(1, Math.ceil(width / CELL));
  rows = Math.max(1, Math.ceil(height / CELL));
  if (imgA.complete && imgA.naturalWidth) lumaA = sampleLuma(imgA);
  if (imgB.complete && imgB.naturalWidth) lumaB = sampleLuma(imgB);
}

function resize() {
  width = Math.max(1, frame.clientWidth);
  height = Math.max(1, frame.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  rebuildSamples();
  render();
}

function render() {
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = PAPER_COLOR;
  ctx.fillRect(0, 0, width, height);
  if (!lumaA || !lumaB) return;

  const p = state.progress;
  // Bell curve peaking at 0.5 for the halftone midpoint
  const halftone = Math.sin(p * Math.PI);
  const photoAlpha = 1 - halftone * 0.92;

  if (photoAlpha > 0.02) {
    ctx.save();
    ctx.globalAlpha = photoAlpha * (1 - p);
    ctx.drawImage(imgA, 0, 0, width, height);
    ctx.globalAlpha = photoAlpha * p;
    ctx.drawImage(imgB, 0, 0, width, height);
    ctx.restore();
  }

  if (halftone > 0.02) {
    ctx.save();
    ctx.globalAlpha = halftone;
    ctx.fillStyle = PAPER_COLOR;
    ctx.fillRect(0, 0, width, height);

    const maxR = CELL * 0.48;
    ctx.fillStyle = INK_COLOR;
    ctx.beginPath();
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const idx = r * cols + c;
        const luma = lumaA[idx] * (1 - p) + lumaB[idx] * p;
        const rad = (1 - luma) * maxR;
        if (rad < 0.8) continue;
        const cx = (c + 0.5) * CELL;
        const cy = (r + 0.5) * CELL;
        ctx.moveTo(cx + rad, cy);
        ctx.arc(cx, cy, rad, 0, Math.PI * 2);
      }
    }
    ctx.fill();

    // Subtle offset accent screen for duotone richness
    ctx.fillStyle = ACCENT_COLOR;
    ctx.globalAlpha = halftone * 0.42;
    ctx.beginPath();
    for (let r = 0; r < rows; r += 2) {
      for (let c = 0; c < cols; c += 2) {
        const idx = r * cols + c;
        const luma = lumaA[idx] * (1 - p) + lumaB[idx] * p;
        const rad = (1 - luma) * maxR * 0.85;
        if (rad < 1.2) continue;
        const cx = (c + 0.72) * CELL;
        const cy = (r + 0.72) * CELL;
        ctx.moveTo(cx + rad, cy);
        ctx.arc(cx, cy, rad, 0, Math.PI * 2);
      }
    }
    ctx.fill();
    ctx.restore();
  }

  if (p < 0.2) phaseOut.textContent = 'PLATE A';
  else if (p > 0.8) phaseOut.textContent = 'PLATE B';
  else phaseOut.textContent = 'HALFTONE 50%';
}

imgA.onload = () => {
  rebuildSamples();
  render();
};
imgB.onload = () => {
  rebuildSamples();
  render();
};
imgA.src = SRC_A;
imgB.src = SRC_B;

new ResizeObserver(resize).observe(frame);
resize();

gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
}).to(state, {
  progress: 1,
  duration: 1,
  ease: 'none',
  onUpdate: render,
});
