/**
 * Cutout window pan type: oversized Mona Sans letterforms act as a stencil cutout mask via
 * Canvas 2D source-in compositing, revealing a vivid multi-layered gradient landscape panning
 * smoothly across the horizon behind the typography.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const LINES = ['HORIZON', 'DRIFT']; // oversized stencil lines cut out of the gallery mat
const PAN_SPEED = 145; // horizontal pixels per second of landscape parallax pan
const RIDGE_LAYERS = [
  { speed: 0.35, baseY: 0.42, amp: 0.11, freq: 0.0042, colorTop: '#f97316', colorBot: '#9333ea' },
  { speed: 0.65, baseY: 0.56, amp: 0.1, freq: 0.0058, colorTop: '#ec4899', colorBot: '#1d4ed8' },
  { speed: 1.0, baseY: 0.69, amp: 0.085, freq: 0.0074, colorTop: '#06b6d4', colorBot: '#0f172a' },
  { speed: 1.38, baseY: 0.81, amp: 0.07, freq: 0.0092, colorTop: '#10b981', colorBot: '#064e3b' },
];
const WARMUP_SEC = 0.6; // clock offset so the opening frame sits inside vivid horizon light
// ---------------------------------------------------------------------------------------------

const wrap = document.querySelector('[data-wrap]');
const canvas = document.querySelector('[data-canvas]');
const coordsEl = document.querySelector('[data-coords]');
const ctx = canvas.getContext('2d');
const maskCanvas = document.createElement('canvas');
const maskCtx = maskCanvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const MAT_COLOR = '#f6f4ef';
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let width = 1;
let height = 1;
let fontSize = 180;
let startAt = performance.now();

function buildStencilMat() {
  maskCanvas.width = canvas.width;
  maskCanvas.height = canvas.height;
  maskCtx.setTransform(DPR, 0, 0, DPR, 0, 0);

  // Fill the matte gallery paper cover, then punch both oversized lines cleanly out of it.
  maskCtx.globalCompositeOperation = 'source-over';
  maskCtx.fillStyle = MAT_COLOR;
  maskCtx.fillRect(0, 0, width, height);

  maskCtx.font = `900 ${fontSize.toFixed(1)}px "Mona Sans Var", sans-serif`;
  maskCtx.textAlign = 'center';
  maskCtx.textBaseline = 'middle';
  const lineGap = fontSize * 0.88;
  const firstY = height * 0.5 - ((LINES.length - 1) * lineGap) / 2;

  maskCtx.globalCompositeOperation = 'destination-out';
  maskCtx.fillStyle = '#000000';
  for (let i = 0; i < LINES.length; i++) {
    maskCtx.fillText(LINES[i], width * 0.5, firstY + i * lineGap);
  }

  // Crisp hairline bevel around the punched stencil edges.
  maskCtx.globalCompositeOperation = 'source-over';
  maskCtx.strokeStyle = 'rgba(22, 22, 24, 0.16)';
  maskCtx.lineWidth = 1.25;
  for (let i = 0; i < LINES.length; i++) {
    maskCtx.strokeText(LINES[i], width * 0.5, firstY + i * lineGap);
  }
}

function layout() {
  width = Math.max(1, wrap.clientWidth);
  height = Math.max(1, wrap.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  // Fit the widest line cleanly inside 90% of the stage width and height.
  const targetW = width * 0.9;
  const maxByHeight = height * 0.45;
  ctx.font = '900 100px "Mona Sans Var", sans-serif';
  const measured = Math.max(...LINES.map((line) => ctx.measureText(line).width));
  fontSize = Math.min(maxByHeight, (targetW / Math.max(1, measured)) * 100);
  buildStencilMat();
}

function drawLandscape(t) {
  const pan = t * PAN_SPEED;

  // Vivid smoothly panning sky gradient.
  const shift = ((pan * 0.45) % width) / width;
  const sky = ctx.createLinearGradient(0, 0, width, height);
  const huePhase = t * 0.55;
  const stopMid = 0.45 + 0.16 * Math.sin(huePhase);
  sky.addColorStop(0, '#ff4d3d');
  sky.addColorStop(Math.max(0.18, stopMid - 0.18), '#ffbe0b');
  sky.addColorStop(stopMid, '#f72585');
  sky.addColorStop(Math.min(0.86, stopMid + 0.24), '#3a0ca3');
  sky.addColorStop(1, '#00b4d8');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);

  // Moving luminous solar orb sweeping smoothly behind the upper letterforms.
  const orbX = ((width * 0.18 + pan * 1.15) % (width + 260)) - 130;
  const orbY = height * (0.32 + 0.08 * Math.sin(t * 0.9 + shift * 6.28));
  const orbRadius = Math.min(width, height) * 0.28;
  const sun = ctx.createRadialGradient(orbX, orbY, orbRadius * 0.08, orbX, orbY, orbRadius);
  sun.addColorStop(0, 'rgba(255, 251, 214, 0.98)');
  sun.addColorStop(0.35, 'rgba(255, 194, 52, 0.85)');
  sun.addColorStop(0.7, 'rgba(255, 79, 88, 0.35)');
  sun.addColorStop(1, 'rgba(255, 79, 88, 0)');
  ctx.fillStyle = sun;
  ctx.fillRect(0, 0, width, height);

  // Four panning gradient mountain/dune silhouette horizons.
  for (let l = 0; l < RIDGE_LAYERS.length; l++) {
    const layer = RIDGE_LAYERS[l];
    const grad = ctx.createLinearGradient(0, height * (layer.baseY - layer.amp), 0, height);
    grad.addColorStop(0, layer.colorTop);
    grad.addColorStop(1, layer.colorBot);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, height);
    const step = 14;
    const offset = pan * layer.speed + l * 190;
    for (let x = 0; x <= width + step; x += step) {
      const sample = x + offset;
      const ridge =
        Math.sin(sample * layer.freq) * 0.58 +
        Math.sin(sample * layer.freq * 2.13 + 1.4) * 0.28 +
        Math.cos(sample * layer.freq * 0.57 - 0.8) * 0.14;
      const y = height * (layer.baseY + ridge * layer.amp);
      ctx.lineTo(x, y);
    }
    ctx.lineTo(width, height);
    ctx.closePath();
    ctx.fill();
  }
}

function render(nowSec) {
  const t = nowSec + WARMUP_SEC;
  ctx.globalCompositeOperation = 'source-over';
  drawLandscape(t);
  // Stamp the pre-punched paper stencil mat directly over the panning landscape.
  ctx.drawImage(maskCanvas, 0, 0, width, height);

  const panPx = Math.round(t * PAN_SPEED) % 9999;
  const az = Math.round((t * 38) % 360);
  coordsEl.textContent = `PAN ${String(panPx).padStart(4, '0')} PX · AZIMUTH ${String(az).padStart(3, '0')}°`;
}

async function init() {
  await document.fonts.load('900 140px "Mona Sans Var"');
  new ResizeObserver(() => {
    layout();
    render((performance.now() - startAt) / 1000);
  }).observe(wrap);
  layout();
  startAt = performance.now();
  render(0);

  if (!reduced) {
    gsap.ticker.add(() => {
      render((performance.now() - startAt) / 1000);
    });
  }
}

init();
