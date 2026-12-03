/**
 * Kaleidoscope Ink Bloom.
 *
 * Symmetric 8-fold radial calligraphic brush strokes bloom continuously outward in
 * staggered overlapping waves over warm washi paper with capillary wet-ink bleed halos
 * and multiply pigment layering while the botanical ink mandala rotates.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FOLDS = 8; // radial kaleidoscope symmetry count
const WAVE_PERIOD = 6.4; // seconds for each radial ink petal wave to unfurl outward
const ROTATION_SPEED = 0.26; // radians per second the ink flower rotates
const STROKE_SEGMENTS = 24; // curve resolution along each tapered calligraphic ribbon
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const bloomEl = document.querySelector('[data-bloom]');
const rotEl = document.querySelector('[data-rot]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

// Overlapping radial brushstroke layers with staggered phase offsets so the bloom stays lush at every instant.
const STROKES = [
  { offset: 0.0, r0: 0.07, r1: 0.44, a0: 0.02, a1: 0.25, curl: 0.16, w: 0.056, color: '#c73c26', wash: 'rgba(199, 60, 38, 0.15)' },
  { offset: 0.14, r0: 0.11, r1: 0.56, a0: 0.28, a1: 0.05, curl: -0.19, w: 0.048, color: '#1b3564', wash: 'rgba(27, 53, 100, 0.14)' },
  { offset: 0.29, r0: 0.18, r1: 0.7, a0: 0.04, a1: 0.34, curl: 0.22, w: 0.06, color: '#1a7a74', wash: 'rgba(26, 122, 116, 0.14)' },
  { offset: 0.43, r0: 0.24, r1: 0.8, a0: 0.33, a1: 0.05, curl: -0.24, w: 0.05, color: '#7b2a5e', wash: 'rgba(123, 42, 94, 0.13)' },
  { offset: 0.57, r0: 0.3, r1: 0.88, a0: 0.07, a1: 0.36, curl: 0.2, w: 0.044, color: '#c78726', wash: 'rgba(199, 135, 38, 0.15)' },
  { offset: 0.72, r0: 0.4, r1: 0.96, a0: 0.34, a1: 0.04, curl: -0.2, w: 0.055, color: '#1b3564', wash: 'rgba(27, 53, 100, 0.13)' },
  { offset: 0.86, r0: 0.52, r1: 1.0, a0: 0.03, a1: 0.29, curl: 0.16, w: 0.036, color: '#c73c26', wash: 'rgba(199, 60, 38, 0.14)' },
];

// Stamen ink droplets orbiting in phase with the blooming petals.
const DOTS = [
  { offset: 0.1, r: 0.46, a: 0.18, size: 0.017, color: '#c78726' },
  { offset: 0.35, r: 0.68, a: 0.23, size: 0.019, color: '#c73c26' },
  { offset: 0.6, r: 0.85, a: 0.16, size: 0.016, color: '#1a7a74' },
  { offset: 0.82, r: 0.96, a: 0.3, size: 0.014, color: '#7b2a5e' },
];

const leftX = new Float32Array(STROKE_SEGMENTS + 1);
const leftY = new Float32Array(STROKE_SEGMENTS + 1);
const rightX = new Float32Array(STROKE_SEGMENTS + 1);
const rightY = new Float32Array(STROKE_SEGMENTS + 1);
const spineX = new Float32Array(STROKE_SEGMENTS + 1);
const spineY = new Float32Array(STROKE_SEGMENTS + 1);

let width = 1;
let height = 1;
let cx = 0;
let cy = 0;
let maxR = 260;
let paperGlow = null;

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  const side = width >= 900;
  cx = side ? width * 0.65 : width * 0.5;
  cy = side ? height * 0.5 : height * 0.57;
  maxR = Math.min(width * (side ? 0.34 : 0.44), height * 0.44);

  paperGlow = ctx.createRadialGradient(cx, cy, maxR * 0.08, cx, cy, maxR * 1.25);
  paperGlow.addColorStop(0, 'rgba(255, 252, 244, 0.72)');
  paperGlow.addColorStop(0.65, 'rgba(245, 239, 228, 0.12)');
  paperGlow.addColorStop(1, 'rgba(225, 214, 196, 0.35)');
}

function easeOutCubic(x) {
  const inv = 1 - x;
  return 1 - inv * inv * inv;
}

function buildRibbon(stroke, growth, widthMul, sway) {
  const rStart = stroke.r0 * maxR * (0.7 + 0.3 * growth);
  const rEnd = (stroke.r0 + (stroke.r1 - stroke.r0) * growth) * maxR;
  const baseW = stroke.w * maxR * widthMul * (0.48 + 0.52 * growth);

  for (let i = 0; i <= STROKE_SEGMENTS; i++) {
    const u = i / STROKE_SEGMENTS;
    const r = rStart + (rEnd - rStart) * u;
    const ang =
      stroke.a0 +
      (stroke.a1 - stroke.a0) * u +
      Math.sin(u * Math.PI) * stroke.curl * growth +
      Math.sin(sway + u * 2.8) * 0.055;
    spineX[i] = Math.cos(ang) * r;
    spineY[i] = Math.sin(ang) * r;
  }

  for (let i = 0; i <= STROKE_SEGMENTS; i++) {
    const i0 = Math.max(0, i - 1);
    const i1 = Math.min(STROKE_SEGMENTS, i + 1);
    const tx = spineX[i1] - spineX[i0];
    const ty = spineY[i1] - spineY[i0];
    const len = Math.hypot(tx, ty) || 1;
    const nx = -ty / len;
    const ny = tx / len;

    const u = i / STROKE_SEGMENTS;
    const taper = Math.pow(Math.sin(u * Math.PI), 0.72) * (0.86 + 0.14 * Math.sin(u * 9.4));
    const halfW = baseW * taper;
    leftX[i] = spineX[i] + nx * halfW;
    leftY[i] = spineY[i] + ny * halfW;
    rightX[i] = spineX[i] - nx * halfW;
    rightY[i] = spineY[i] - ny * halfW;
  }
}

function traceRibbonPath() {
  ctx.beginPath();
  ctx.moveTo(leftX[0], leftY[0]);
  for (let i = 1; i <= STROKE_SEGMENTS; i++) {
    ctx.lineTo(leftX[i], leftY[i]);
  }
  for (let i = STROKE_SEGMENTS; i >= 0; i--) {
    ctx.lineTo(rightX[i], rightY[i]);
  }
  ctx.closePath();
}

function render(now) {
  const t = now + 1.4;
  const rot = t * ROTATION_SPEED;
  const breathe = 0.78 + 0.22 * Math.sin(t * 0.95);
  const rotDeg = (((rot * 180) / Math.PI) % 360 + 360) % 360;

  bloomEl.textContent = `${String(Math.round(breathe * 100)).padStart(2, '0')}%`;
  rotEl.textContent = `${String(Math.round(rotDeg)).padStart(3, '0')}°`;

  // Warm handmade washi paper backdrop.
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#f5efe4';
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = paperGlow;
  ctx.fillRect(0, 0, width, height);

  // Etched compass guides behind the rotating ink flower.
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = 'rgba(25, 22, 19, 0.065)';
  ctx.lineWidth = 1;
  for (const frac of [0.34, 0.66, 0.98]) {
    ctx.beginPath();
    ctx.arc(0, 0, maxR * frac, 0, Math.PI * 2);
    ctx.stroke();
  }
  const wedgeAngle = (Math.PI * 2) / FOLDS;
  ctx.setLineDash([3, 6]);
  for (let f = 0; f < FOLDS; f++) {
    const a = rot + f * wedgeAngle;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * maxR * 1.06, Math.sin(a) * maxR * 1.06);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.restore();

  // Continuous overlapping 8-fold radial ink blooms with multiply pigment blending.
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.globalCompositeOperation = 'multiply';

  for (let s = 0; s < STROKES.length; s++) {
    const st = STROKES[s];
    const phase = ((t / WAVE_PERIOD + st.offset) % 1 + 1) % 1;
    // Grow smoothly from 0..0.72, hold near full bloom, then gently dissolve into paper 0.80..1.0.
    const growth = 0.25 + 0.75 * easeOutCubic(Math.min(1, phase / 0.72));
    const fadeIn = Math.min(1, phase / 0.14);
    const fadeOut = phase > 0.78 ? Math.max(0, (1 - phase) / 0.22) : 1;
    const alpha = fadeIn * fadeOut;
    if (alpha <= 0.02) continue;

    // Subtle per-layer counter-rotation makes petals fan open organically.
    const layerRot = (s % 2 === 0 ? 1 : -1) * Math.sin(t * 0.55 + s) * 0.09;

    // Pass 1: wider capillary wet-ink bleed halo.
    buildRibbon(st, growth, 1.54, t * 1.15 + s * 1.3);
    ctx.fillStyle = st.wash;
    ctx.globalAlpha = 0.9 * alpha;
    for (let f = 0; f < FOLDS; f++) {
      ctx.save();
      ctx.rotate(f * wedgeAngle + layerRot);
      traceRibbonPath();
      ctx.fill();
      ctx.scale(1, -1);
      traceRibbonPath();
      ctx.fill();
      ctx.restore();
    }

    // Pass 2: rich mineral pigment brushstroke core.
    buildRibbon(st, growth, 1.0, t * 1.15 + s * 1.3);
    ctx.fillStyle = st.color;
    ctx.globalAlpha = 0.7 * alpha;
    for (let f = 0; f < FOLDS; f++) {
      ctx.save();
      ctx.rotate(f * wedgeAngle + layerRot);
      traceRibbonPath();
      ctx.fill();
      ctx.scale(1, -1);
      traceRibbonPath();
      ctx.fill();
      ctx.restore();
    }
  }

  // Ink-drop stamens blooming symmetrically around outer petals.
  for (let d = 0; d < DOTS.length; d++) {
    const dot = DOTS[d];
    const phase = ((t / WAVE_PERIOD + dot.offset) % 1 + 1) % 1;
    const pulse = Math.sin(phase * Math.PI);
    const dr = dot.r * maxR * (0.72 + 0.28 * easeOutCubic(Math.min(1, phase / 0.75)));
    const rad = dot.size * maxR * (0.35 + 0.65 * pulse);
    const dx = Math.cos(dot.a) * dr;
    const dy = Math.sin(dot.a) * dr;

    ctx.fillStyle = dot.color;
    ctx.globalAlpha = 0.72 * pulse;
    for (let f = 0; f < FOLDS; f++) {
      ctx.save();
      ctx.rotate(f * wedgeAngle);
      ctx.beginPath();
      ctx.arc(dx, dy, rad, 0, Math.PI * 2);
      ctx.arc(dx, -dy, rad, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  // Center ink seal rosette.
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 0.94;
  ctx.fillStyle = '#191613';
  ctx.beginPath();
  ctx.arc(0, 0, maxR * 0.038, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#c78726';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, 0, maxR * 0.066, 0, Math.PI * 2);
  ctx.stroke();

  ctx.restore();
}

new ResizeObserver(() => {
  layout();
  render(performance.now() / 1000);
}).observe(hero);

layout();
render(0);

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
