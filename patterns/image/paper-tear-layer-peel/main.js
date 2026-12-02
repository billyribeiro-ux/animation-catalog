/**
 * Paper tear layer peel: scroll peels an upper photographic plate diagonally away from the
 * top-right corner along a curved paper fold, casting a realistic soft diagonal shadow and
 * revealing a shaded curled underside flap over the alternate plate beneath.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.8; // seconds the peel lags behind scroll
const START_PEEL = 0.16; // initial lifted corner fraction at scroll 0
const END_PEEL = 0.92; // final peeled fraction at scroll 100%
const FOLD_ANGLE = 0.64; // fold axis tilt in radians (diagonal top-right to bottom-left)
const CURL_BULGE = 38; // curved paper bow in pixels along the fold spine
const SHADOW_WIDTH = 68; // cast shadow spread onto the uncovered lower plate
// ---------------------------------------------------------------------------------------------

const wrap = document.querySelector('[data-wrap]');
const canvas = document.querySelector('[data-canvas]');
const pctEl = document.querySelector('[data-pct]');
const labelEl = document.querySelector('[data-label]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
const state = { progress: 0 };

const topBuf = document.createElement('canvas');
const bottomBuf = document.createElement('canvas');
const topImg = new Image();
const bottomImg = new Image();
topImg.src = '/assets/abstract-05.jpg';
bottomImg.src = '/assets/abstract-01.jpg';

let topReady = false;
let bottomReady = false;

function drawCover(targetCtx, img, w, h) {
  const ir = img.naturalWidth / img.naturalHeight;
  const br = w / h;
  let sw = img.naturalWidth;
  let sh = img.naturalHeight;
  let sx = 0;
  let sy = 0;
  if (ir > br) {
    sw = img.naturalHeight * br;
    sx = (img.naturalWidth - sw) * 0.5;
  } else {
    sh = img.naturalWidth / br;
    sy = (img.naturalHeight - sh) * 0.5;
  }
  targetCtx.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
}

function bakeBuffers() {
  if (width < 2 || height < 2) return;
  topBuf.width = width;
  topBuf.height = height;
  bottomBuf.width = width;
  bottomBuf.height = height;
  if (topReady) drawCover(topBuf.getContext('2d'), topImg, width, height);
  if (bottomReady) drawCover(bottomBuf.getContext('2d'), bottomImg, width, height);
}

function resize() {
  width = Math.max(2, wrap.clientWidth);
  height = Math.max(2, wrap.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  bakeBuffers();
  renderPeel(state.progress);
}

function renderPeel(progress) {
  const peel = START_PEEL + (END_PEEL - START_PEEL) * Math.max(0, Math.min(1, progress));
  pctEl.textContent = `PEEL ${Math.round(peel * 100)}%`;
  labelEl.textContent =
    peel < 0.42
      ? 'PLATE A — OCHRE DUNES'
      : peel < 0.72
        ? 'TRANSITION — FOLD REVEAL'
        : 'PLATE B — SPECTRAL MESH';

  if (!topReady || !bottomReady) return;

  ctx.clearRect(0, 0, width, height);

  // 1. Draw the uncovered alternate plate across the full frame.
  ctx.drawImage(bottomBuf, 0, 0, width, height);

  // Fold geometry: unit normal pointing from top-right peeled zone toward bottom-left unpeeled zone.
  const nx = -Math.cos(FOLD_ANGLE);
  const ny = Math.sin(FOLD_ANGLE);
  // Tangent along the fold line.
  const tx = -ny;
  const ty = nx;

  // Projections of the four corners onto the fold normal.
  // Top-right (width, 0) has minimum projection; bottom-left (0, height) has maximum projection.
  const pMin = width * nx;
  const pMax = height * ny;
  const foldDist = pMin + (pMax - pMin) * peel;

  // Center point on the fold line inside the rectangle.
  const cx = width * 0.5;
  const cy = height * 0.5;
  const centerProj = cx * nx + cy * ny;
  const delta = foldDist - centerProj;
  const fx = cx + nx * delta;
  const fy = cy + ny * delta;

  const span = Math.hypot(width, height) * 1.1;
  const ax = fx - tx * span;
  const ay = fy - ty * span;
  const bx = fx + tx * span;
  const by = fy + ty * span;

  // Curve bow bends gently away from the peeled side for organic paper stiffness.
  const bow = CURL_BULGE * Math.sin(peel * Math.PI);
  const ctrlX = fx + nx * bow;
  const ctrlY = fy + ny * bow;

  // 2. Soft curved diagonal shadow cast by the peeling sheet onto the bottom plate.
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.quadraticCurveTo(ctrlX, ctrlY, bx, by);
  ctx.lineTo(bx - nx * span, by - ny * span);
  ctx.lineTo(ax - nx * span, ay - ny * span);
  ctx.closePath();
  ctx.clip();

  const sGrad = ctx.createLinearGradient(
    fx,
    fy,
    fx - nx * (SHADOW_WIDTH + bow * 0.8),
    fy - ny * (SHADOW_WIDTH + bow * 0.8),
  );
  sGrad.addColorStop(0, 'rgba(12, 10, 9, 0.56)');
  sGrad.addColorStop(0.35, 'rgba(12, 10, 9, 0.24)');
  sGrad.addColorStop(1, 'rgba(12, 10, 9, 0)');
  ctx.fillStyle = sGrad;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();

  // 3. Draw the remaining unpeeled portion of the upper plate (side of +normal).
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.quadraticCurveTo(ctrlX, ctrlY, bx, by);
  ctx.lineTo(bx + nx * span, by + ny * span);
  ctx.lineTo(ax + nx * span, ay + ny * span);
  ctx.closePath();
  ctx.clip();

  ctx.drawImage(topBuf, 0, 0, width, height);

  // Subtle crease darkening right inside the unpeeled edge.
  const creaseGrad = ctx.createLinearGradient(fx, fy, fx + nx * 32, fy + ny * 32);
  creaseGrad.addColorStop(0, 'rgba(18, 14, 12, 0.34)');
  creaseGrad.addColorStop(1, 'rgba(18, 14, 12, 0)');
  ctx.fillStyle = creaseGrad;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();

  // 4. Draw the curled-back underside flap reflected across the fold line!
  // Build the reflected rectangle of the peeled region, clipped cleanly to the +normal side.
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.quadraticCurveTo(ctrlX, ctrlY, bx, by);
  ctx.lineTo(bx + nx * span, by + ny * span);
  ctx.lineTo(ax + nx * span, ay + ny * span);
  ctx.closePath();
  ctx.clip();

  // Reflection matrix across the line (nx * x + ny * y = foldDist):
  // R = I - 2 * n * n^T, translation = 2 * foldDist * n.
  const r00 = 1 - 2 * nx * nx;
  const r01 = -2 * nx * ny;
  const r10 = -2 * nx * ny;
  const r11 = 1 - 2 * ny * ny;
  const rtx = 2 * foldDist * nx;
  const rty = 2 * foldDist * ny;

  ctx.save();
  ctx.transform(r00, r10, r01, r11, rtx, rty);

  // Drop shadow underneath the curled flap resting on the unpeeled sheet.
  ctx.shadowColor = 'rgba(18, 14, 12, 0.38)';
  ctx.shadowBlur = 28;
  ctx.shadowOffsetX = -nx * 10;
  ctx.shadowOffsetY = -ny * 10;

  // Warm cotton paper backing + subtle bleed-through ghost of the top plate.
  ctx.fillStyle = '#ece5d8';
  ctx.fillRect(0, 0, width, height);
  ctx.shadowColor = 'transparent';

  ctx.globalAlpha = 0.22;
  ctx.drawImage(topBuf, 0, 0, width, height);
  ctx.globalAlpha = 1;

  // Cylindrical specular lighting gradient across the paper curl back.
  const curlDepth = Math.max(90, Math.min(width, height) * 0.42);
  const curlGrad = ctx.createLinearGradient(
    fx,
    fy,
    fx - nx * curlDepth,
    fy - ny * curlDepth,
  );
  curlGrad.addColorStop(0, 'rgba(30, 24, 20, 0.28)');
  curlGrad.addColorStop(0.16, 'rgba(255, 252, 246, 0.58)');
  curlGrad.addColorStop(0.45, 'rgba(220, 212, 198, 0.22)');
  curlGrad.addColorStop(1, 'rgba(90, 80, 68, 0.16)');
  ctx.fillStyle = curlGrad;
  ctx.fillRect(0, 0, width, height);

  // Crisp paper deckle rim border on the underside sheet.
  ctx.strokeStyle = 'rgba(255, 252, 245, 0.85)';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, width - 2, height - 2);
  ctx.restore();

  // Thin luminous highlight right along the curved fold crest.
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.quadraticCurveTo(ctrlX, ctrlY, bx, by);
  ctx.strokeStyle = 'rgba(255, 252, 244, 0.65)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.restore();
}

function onImageLoad() {
  if (topImg.complete && topImg.naturalWidth > 0) topReady = true;
  if (bottomImg.complete && bottomImg.naturalWidth > 0) bottomReady = true;
  if (topReady && bottomReady) {
    bakeBuffers();
    renderPeel(state.progress);
  }
}

topImg.addEventListener('load', onImageLoad);
bottomImg.addEventListener('load', onImageLoad);
onImageLoad();

new ResizeObserver(resize).observe(wrap);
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

timeline.to(state, {
  progress: 1,
  onUpdate: () => renderPeel(state.progress),
}, 0);
