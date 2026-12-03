/**
 * Top-right paper curl peel revealing the next photographic plate beneath
 * with a soft cast shadow and warm matte paper backing.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.8; // seconds the curl lags behind scroll
const MIN_PEEL = 0.08; // subtle corner lift at scroll 0
const MAX_PEEL = 0.96; // nearly complete peel at scroll 1
const SHADOW_WIDTH = 54; // cast shadow softness in px
// ---------------------------------------------------------------------------------------------

const wrap = document.querySelector('[data-wrap]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const label = document.querySelector('[data-label]');
const readout = document.querySelector('[data-progress]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let width = 860;
let height = 537;

const imgA = new Image();
const imgB = new Image();
imgA.src = '/assets/abstract-02.jpg';
imgB.src = '/assets/abstract-07.jpg';

const state = { peel: MIN_PEEL };

function drawCover(img) {
  if (!img.complete || !img.naturalWidth) return;
  const scale = Math.max(width / img.naturalWidth, height / img.naturalHeight);
  const sw = img.naturalWidth * scale;
  const sh = img.naturalHeight * scale;
  ctx.drawImage(img, (width - sw) / 2, (height - sh) / 2, sw, sh);
}

function reflectPoint(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len2 = dx * dx + dy * dy || 1;
  const t = ((px - x1) * dx + (py - y1) * dy) / len2;
  const projX = x1 + t * dx;
  const projY = y1 + t * dy;
  return [2 * projX - px, 2 * projY - py];
}

function render() {
  ctx.clearRect(0, 0, width, height);

  // Underlying Plate B
  drawCover(imgB);

  const p = state.peel;
  // Fold line crosses top edge at (topX, 0) and right edge at (width, rightY).
  const topX = width - p * (width + height * 0.95);
  const rightY = p * (height + width * 0.85);

  // Clip to unpeeled region (below-left of the fold line) and draw Plate A.
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(topX, 0);
  ctx.lineTo(width, rightY);
  ctx.lineTo(width, height);
  ctx.lineTo(0, height);
  ctx.closePath();
  ctx.clip();
  drawCover(imgA);
  ctx.restore();

  // Normal pointing into the peeled (top-right) region.
  const fx = width - topX;
  const fy = rightY;
  const flen = Math.hypot(fx, fy) || 1;
  const nx = fy / flen;
  const ny = -fx / flen;

  // Cast shadow onto Plate B just behind the fold.
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(topX, 0);
  ctx.lineTo(width, 0);
  ctx.lineTo(width, rightY);
  ctx.closePath();
  ctx.clip();
  const midX = (topX + width) * 0.5;
  const midY = rightY * 0.5;
  const shadowGrad = ctx.createLinearGradient(
    midX,
    midY,
    midX + nx * SHADOW_WIDTH,
    midY + ny * SHADOW_WIDTH
  );
  shadowGrad.addColorStop(0, 'rgba(18, 15, 12, 0.44)');
  shadowGrad.addColorStop(0.5, 'rgba(18, 15, 12, 0.14)');
  shadowGrad.addColorStop(1, 'rgba(18, 15, 12, 0)');
  ctx.fillStyle = shadowGrad;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();

  // Curled-back paper flap (reflection of the top-right corner across the fold line).
  const [rx, ry] = reflectPoint(width, 0, topX, 0, width, rightY);
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(topX, 0);
  ctx.lineTo(rx, ry);
  ctx.lineTo(width, rightY);
  ctx.closePath();

  const curlGrad = ctx.createLinearGradient(midX, midY, rx, ry);
  curlGrad.addColorStop(0, '#cfc7b8');
  curlGrad.addColorStop(0.24, '#f8f5ee');
  curlGrad.addColorStop(0.75, '#e8e1d4');
  curlGrad.addColorStop(1, '#d8d0c1');
  ctx.fillStyle = curlGrad;
  ctx.shadowColor = 'rgba(20, 17, 14, 0.28)';
  ctx.shadowBlur = 22;
  ctx.shadowOffsetX = -6;
  ctx.shadowOffsetY = 8;
  ctx.fill();

  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = 'rgba(25, 23, 20, 0.18)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();

  label.textContent = p < 0.55 ? 'Plate I · Arcs' : 'Plate II · Circles';
  readout.textContent = `${String(Math.round(p * 100)).padStart(2, '0')}%`;
}

function resize() {
  const rect = wrap.getBoundingClientRect();
  width = Math.max(1, rect.width);
  height = Math.max(1, rect.height);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  render();
}

gsap.to(state, {
  peel: MAX_PEEL,
  ease: 'none',
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
  onUpdate: render,
});

Promise.all([
  new Promise((resolve) => (imgA.onload = resolve)),
  new Promise((resolve) => (imgB.onload = resolve)),
]).then(resize);

window.addEventListener('resize', resize);
resize();
