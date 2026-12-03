/**
 * Duotone Split Diagonal Grade.
 *
 * Pre-computes two duotone offscreen buffers (warm sepia and cool slate) from a sculpted studio
 * plate, then scrubs a crisp 45-degree diagonal clipping divider across the plate on scroll.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const IMAGE_SRC = '/assets/sequence/frame-018.jpg';
const SCRUB = 0.75; // scroll smoothing lag in seconds
const START_SWEEP = 0.14; // initial diagonal position so the 45-degree seam is legible at rest
const END_SWEEP = 0.88; // final diagonal position after full scroll sweep
const WARM_SHADOW = [26, 16, 10];
const WARM_HIGHLIGHT = [248, 214, 168];
const COOL_SHADOW = [12, 20, 32];
const COOL_HIGHLIGHT = [184, 214, 238];
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const labelEl = document.querySelector('[data-label]');
const fillEl = document.querySelector('[data-fill]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const BUF_W = 960;
const BUF_H = 600;

const warmCanvas = document.createElement('canvas');
const coolCanvas = document.createElement('canvas');
warmCanvas.width = coolCanvas.width = BUF_W;
warmCanvas.height = coolCanvas.height = BUF_H;

let width = 1;
let height = 1;
let ready = false;
const state = { progress: 0 };

function mixRGB(shadow, hi, t) {
  return [
    Math.round(shadow[0] + (hi[0] - shadow[0]) * t),
    Math.round(shadow[1] + (hi[1] - shadow[1]) * t),
    Math.round(shadow[2] + (hi[2] - shadow[2]) * t),
  ];
}

function buildGrades(img) {
  const wCtx = warmCanvas.getContext('2d');
  const cCtx = coolCanvas.getContext('2d');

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

  wCtx.drawImage(img, sx, sy, sw, sh, 0, 0, BUF_W, BUF_H);
  const src = wCtx.getImageData(0, 0, BUF_W, BUF_H);
  const warmData = wCtx.createImageData(BUF_W, BUF_H);
  const coolData = cCtx.createImageData(BUF_W, BUF_H);
  const s = src.data;
  const w = warmData.data;
  const c = coolData.data;

  for (let i = 0; i < s.length; i += 4) {
    const raw = (0.299 * s[i] + 0.587 * s[i + 1] + 0.114 * s[i + 2]) / 255;
    // Gentle S-curve contrast for rich studio metal highlights.
    const luma = Math.max(0, Math.min(1, raw * raw * (3 - 2 * raw) * 0.85 + raw * 0.15));
    const [wr, wg, wb] = mixRGB(WARM_SHADOW, WARM_HIGHLIGHT, luma);
    const [cr, cg, cb] = mixRGB(COOL_SHADOW, COOL_HIGHLIGHT, luma);

    w[i] = wr;
    w[i + 1] = wg;
    w[i + 2] = wb;
    w[i + 3] = 255;

    c[i] = cr;
    c[i + 1] = cg;
    c[i + 2] = cb;
    c[i + 3] = 255;
  }

  wCtx.putImageData(warmData, 0, 0);
  cCtx.putImageData(coolData, 0, 0);
  ready = true;
}

function resize() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function render() {
  if (!ready) return;
  const p = state.progress;
  const sweep = START_SWEEP + (END_SWEEP - START_SWEEP) * p;
  // Exact 45-degree diagonal: x + y = k, where k spans from 0 (top-left) to width + height (bottom-right).
  const k = sweep * (width + height);

  ctx.clearRect(0, 0, width, height);

  // Full plate in cool slate beneath.
  ctx.drawImage(coolCanvas, 0, 0, BUF_W, BUF_H, 0, 0, width, height);

  // Warm sepia clipped to the upper-left side of x + y <= k (exact 45-degree line).
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(k, 0);
  ctx.lineTo(0, k);
  ctx.closePath();
  ctx.clip();
  ctx.drawImage(warmCanvas, 0, 0, BUF_W, BUF_H, 0, 0, width, height);
  ctx.restore();

  // Compute visible endpoints of x + y = k clamped to the plate rectangle.
  const xTop = Math.min(width, k);
  const yTop = Math.max(0, k - width);
  const xBot = Math.max(0, k - height);
  const yBot = Math.min(height, k);

  // Subtle shadow + razor-sharp 45-degree ivory divider hairline.
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(xTop, yTop);
  ctx.lineTo(xBot, yBot);
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.lineWidth = 6;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(xTop, yTop);
  ctx.lineTo(xBot, yBot);
  ctx.strokeStyle = '#f6efe4';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Small precision 45° caliper diamond centered on the divider segment.
  const mx = (xTop + xBot) * 0.5;
  const my = (yTop + yBot) * 0.5;
  ctx.translate(mx, my);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = '#101216';
  ctx.strokeStyle = '#f6efe4';
  ctx.lineWidth = 1.5;
  ctx.fillRect(-6, -6, 12, 12);
  ctx.strokeRect(-6, -6, 12, 12);
  ctx.restore();

  const warmPct = Math.round(sweep * 100);
  labelEl.textContent = `SEPIA ${String(warmPct).padStart(2, '0')}% / SLATE ${String(100 - warmPct).padStart(2, '0')}%`;
  gsap.set(fillEl, { scaleX: p });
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
  buildGrades(img);
  render();
};
