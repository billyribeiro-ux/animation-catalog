/**
 * Ink Drop Radial Unmask.
 *
 * Pre-grades an editorial plate to high-contrast silver-gelatin monochrome on an offscreen
 * canvas, then blooms three overlapping circular ink drops with subtle organic bleed rims on
 * scroll using offscreen source-in compositing over warm archival rag paper.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const IMAGE_SRC = '/assets/sequence/frame-036.jpg';
const PAPER_COLOR = '#f3ede2';
const SCRUB = 0.8; // scroll smoothing lag in seconds
const CONTRAST = 1.42; // silver-gelatin contrast multiplier for the unveiled plate
const DROPS = [
  { x: 0.30, y: 0.44, start: 0.0, end: 0.88, baseR: 0.105, seed: 1.3 },
  { x: 0.67, y: 0.35, start: 0.06, end: 0.94, baseR: 0.09, seed: 2.9 },
  { x: 0.51, y: 0.68, start: 0.12, end: 1.0, baseR: 0.085, seed: 4.7 },
];
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const phaseEl = document.querySelector('[data-phase]');
const pctEl = document.querySelector('[data-pct]');
const fillEl = document.querySelector('[data-fill]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const BUF_W = 960;
const BUF_H = 600;

const plateCanvas = document.createElement('canvas');
plateCanvas.width = BUF_W;
plateCanvas.height = BUF_H;

const maskCanvas = document.createElement('canvas');
const maskCtx = maskCanvas.getContext('2d');

let width = 1;
let height = 1;
let ready = false;
const state = { progress: 0 };

function buildPlate(img) {
  const pCtx = plateCanvas.getContext('2d');
  const imgAspect = img.naturalWidth / img.naturalHeight;
  const bufAspect = BUF_W / BUF_H;
  let sx = 0;
  let sy = 0;
  let sw = img.naturalWidth;
  let sh = img.naturalHeight;
  if (imgAspect > bufAspect) {
    sw = img.naturalHeight * bufAspect;
    sx = (img.naturalWidth - sw) * 0.5;
  } else {
    sh = img.naturalWidth / bufAspect;
    sy = (img.naturalHeight - sh) * 0.5;
  }
  pCtx.drawImage(img, sx, sy, sw, sh, 0, 0, BUF_W, BUF_H);
  const data = pCtx.getImageData(0, 0, BUF_W, BUF_H);
  const d = data.data;
  for (let i = 0; i < d.length; i += 4) {
    const luma = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255;
    const boosted = Math.max(0, Math.min(1, (luma - 0.48) * CONTRAST + 0.5));
    const v = Math.round(boosted * 246 + 6);
    // Warm silver-gelatin ink tone.
    d[i] = v;
    d[i + 1] = Math.round(v * 0.99);
    d[i + 2] = Math.round(v * 0.96);
    d[i + 3] = 255;
  }
  pCtx.putImageData(data, 0, 0);
  ready = true;
}

function resize() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  maskCanvas.width = canvas.width;
  maskCanvas.height = canvas.height;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  maskCtx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function traceInkBlob(targetCtx, cx, cy, radius, seed, wobbleAmp) {
  const steps = 64;
  targetCtx.beginPath();
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const ripple =
      Math.sin(a * 3 + seed) * 0.45 +
      Math.cos(a * 5 - seed * 1.7) * 0.32 +
      Math.sin(a * 9 + seed * 2.3) * 0.18;
    const r = radius * (1 + ripple * wobbleAmp);
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i === 0) targetCtx.moveTo(x, y);
    else targetCtx.lineTo(x, y);
  }
  targetCtx.closePath();
}

function bloomCurve(t) {
  return t ** 1.75;
}

function render() {
  if (!ready) return;
  const p = state.progress;
  const minDim = Math.min(width, height);
  const fullR = Math.hypot(width, height) * 0.86;

  // Warm archival cotton paper background.
  ctx.fillStyle = PAPER_COLOR;
  ctx.fillRect(0, 0, width, height);

  // Subtle paper registration rules for editorial print context.
  ctx.strokeStyle = 'rgba(22, 20, 17, 0.06)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(width * 0.5, 0);
  ctx.lineTo(width * 0.5, height);
  ctx.moveTo(0, height * 0.5);
  ctx.lineTo(width, height * 0.5);
  ctx.stroke();

  // Compute each circular ink drop's current bloom radius.
  const dropStates = DROPS.map((drop) => {
    const local = Math.max(0, Math.min(1, (p - drop.start) / (drop.end - drop.start)));
    const startR = drop.baseR * minDim;
    const r = startR + (fullR - startR) * bloomCurve(local);
    const wobble = (1 - local * 0.55) * 0.055;
    return {
      cx: drop.x * width,
      cy: drop.y * height,
      r,
      seed: drop.seed,
      wobble,
    };
  });

  // Draw soft wet-ink outer halo rings onto the rag paper before masking the photo.
  ctx.save();
  for (const d of dropStates) {
    traceInkBlob(ctx, d.cx, d.cy, d.r + 5, d.seed, d.wobble * 1.15);
    ctx.fillStyle = 'rgba(20, 18, 16, 0.18)';
    ctx.fill();
    traceInkBlob(ctx, d.cx, d.cy, d.r + 2, d.seed, d.wobble);
    ctx.fillStyle = 'rgba(20, 18, 16, 0.62)';
    ctx.fill();
  }
  ctx.restore();

  // Composite the high-contrast editorial plate inside the union of all 3 ink drops.
  maskCtx.clearRect(0, 0, width, height);
  maskCtx.globalCompositeOperation = 'source-over';
  maskCtx.fillStyle = '#000';
  for (const d of dropStates) {
    traceInkBlob(maskCtx, d.cx, d.cy, d.r, d.seed, d.wobble);
    maskCtx.fill();
  }

  maskCtx.globalCompositeOperation = 'source-in';
  maskCtx.drawImage(plateCanvas, 0, 0, BUF_W, BUF_H, 0, 0, width, height);
  maskCtx.globalCompositeOperation = 'source-over';

  ctx.drawImage(maskCanvas, 0, 0, width, height);

  const coverage = Math.round(8 + p * 92);
  pctEl.textContent = `${String(coverage).padStart(3, '0')}%`;
  gsap.set(fillEl, { scaleX: p });
  if (p < 0.15) phaseEl.textContent = '3 DROPS · SEEDED';
  else if (p < 0.88) phaseEl.textContent = 'INK BLOOMING · OVERLAP';
  else phaseEl.textContent = 'PLATE UNVEILED · 100%';
}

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
    duration: 1,
    ease: 'none',
    onUpdate: render,
  },
  0
);

new ResizeObserver(() => {
  resize();
  render();
}).observe(stage);
resize();

const img = new Image();
img.src = IMAGE_SRC;
img.onload = () => {
  buildPlate(img);
  render();
};
