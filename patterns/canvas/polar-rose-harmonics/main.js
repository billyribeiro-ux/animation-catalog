/**
 * Animated Maurer and polar rose curves smoothly morphing their petal ratio k = n/d.
 *
 * Cycles smoothly across curated rational harmonic presets (n, d, Maurer step angle) using
 * smoothstep interpolation. Renders an architectural polar compass reticle, a 360-chord cobalt
 * Maurer hairline web, a secondary phase-shifted harmonic echo and a crisp vermilion outer rose.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PRESETS = [
  { n: 6, d: 1, step: 71, label: '6 / 1' },
  { n: 5, d: 2, step: 47, label: '5 / 2' },
  { n: 7, d: 3, step: 83, label: '7 / 3' },
  { n: 4, d: 1, step: 29, label: '4 / 1' },
  { n: 7, d: 2, step: 59, label: '7 / 2' },
  { n: 5, d: 3, step: 97, label: '5 / 3' },
];
const MORPH_SECONDS = 2.6; // seconds spent gliding between consecutive harmonic presets
const MAURER_STEPS = 360; // chord vertices inscribed inside the polar rose
const ROSE_SAMPLES = 720; // angular samples along the smooth outer polar rose contour
const SPIN_RATE = 0.18; // gentle polar rotation in radians per second
const HAIRLINE_WIDTH = 0.9; // stroke thickness for the inscribed Maurer web
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const ratioEl = document.querySelector('[data-ratio]');
const stepEl = document.querySelector('[data-step]');
const kEl = document.querySelector('[data-k]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let width = 1;
let height = 1;

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function drawCompass(cx, cy, radius, spin) {
  ctx.strokeStyle = 'rgba(20, 34, 58, 0.10)';
  ctx.lineWidth = 1;
  for (let ring = 1; ring <= 4; ring++) {
    ctx.beginPath();
    ctx.arc(cx, cy, (radius * ring) / 4, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Degree spokes around the outer compass rim.
  ctx.strokeStyle = 'rgba(20, 34, 58, 0.14)';
  ctx.beginPath();
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2 + spin * 0.25;
    const major = i % 3 === 0;
    const r0 = radius * (major ? 1.01 : 1.03);
    const r1 = radius * (major ? 1.075 : 1.055);
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
  }
  ctx.stroke();

  // Crosshair axes.
  ctx.strokeStyle = 'rgba(20, 34, 58, 0.08)';
  ctx.beginPath();
  ctx.moveTo(cx - radius * 1.12, cy);
  ctx.lineTo(cx + radius * 1.12, cy);
  ctx.moveTo(cx, cy - radius * 1.12);
  ctx.lineTo(cx, cy + radius * 1.12);
  ctx.stroke();
}

function render(elapsed) {
  ctx.clearRect(0, 0, width, height);

  const cx = width >= 920 ? width * 0.67 : width * 0.5;
  const cy = height * 0.5;
  const radius = Math.min(height * 0.40, width * (width >= 920 ? 0.28 : 0.40));
  const spin = elapsed * SPIN_RATE;

  // Interpolate smoothly between harmonic presets so k = n/d and Maurer step continuously evolve.
  const phase = (elapsed / MORPH_SECONDS) % PRESETS.length;
  const idxA = Math.floor(phase);
  const idxB = (idxA + 1) % PRESETS.length;
  const local = phase - idxA;
  const smooth = local * local * (3 - 2 * local);

  const pA = PRESETS[idxA];
  const pB = PRESETS[idxB];
  const kA = pA.n / pA.d;
  const kB = pB.n / pB.d;
  const k = kA + (kB - kA) * smooth;
  const maurerDeg = pA.step + (pB.step - pA.step) * smooth + Math.sin(elapsed * 0.7) * 6;
  const degToRad = Math.PI / 180;

  drawCompass(cx, cy, radius, spin);

  // Layer 1: delicate cobalt Maurer chord web.
  ctx.strokeStyle = 'rgba(22, 56, 108, 0.34)';
  ctx.lineWidth = HAIRLINE_WIDTH;
  ctx.beginPath();
  for (let i = 0; i <= MAURER_STEPS; i++) {
    const theta = i * maurerDeg * degToRad;
    const r = radius * Math.sin(k * theta);
    const x = cx + r * Math.cos(theta + spin);
    const y = cy + r * Math.sin(theta + spin);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  // Layer 2: secondary phase-shifted harmonic echo in muted ochre-slate.
  const kEcho = k * 0.5 + 1.5;
  ctx.strokeStyle = 'rgba(155, 114, 62, 0.28)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  const maxTheta = Math.PI * 6;
  for (let i = 0; i <= ROSE_SAMPLES; i++) {
    const theta = (i / ROSE_SAMPLES) * maxTheta;
    const r = radius * 0.86 * Math.sin(kEcho * theta);
    const x = cx + r * Math.cos(theta - spin * 0.7);
    const y = cy + r * Math.sin(theta - spin * 0.7);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  // Layer 3: primary vermilion smooth polar rose envelope.
  ctx.strokeStyle = '#c24229';
  ctx.lineWidth = 2.1;
  ctx.beginPath();
  for (let i = 0; i <= ROSE_SAMPLES; i++) {
    const theta = (i / ROSE_SAMPLES) * maxTheta;
    const r = radius * Math.sin(k * theta);
    const x = cx + r * Math.cos(theta + spin);
    const y = cy + r * Math.sin(theta + spin);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  // Orbiting tracer jewel riding the active polar rose curve.
  const traceTheta = elapsed * 2.1;
  const traceR = radius * Math.sin(k * traceTheta);
  const tx = cx + traceR * Math.cos(traceTheta + spin);
  const ty = cy + traceR * Math.sin(traceTheta + spin);

  ctx.strokeStyle = 'rgba(194, 66, 41, 0.45)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(tx, ty);
  ctx.stroke();

  ctx.fillStyle = '#c24229';
  ctx.beginPath();
  ctx.arc(tx, ty, 5.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f5f1e8';
  ctx.beginPath();
  ctx.arc(tx, ty, 2, 0, Math.PI * 2);
  ctx.fill();

  // Center pivot ring.
  ctx.fillStyle = '#14223a';
  ctx.beginPath();
  ctx.arc(cx, cy, 3.5, 0, Math.PI * 2);
  ctx.fill();

  const nearest = local < 0.5 ? pA : pB;
  ratioEl.textContent = nearest.label;
  stepEl.textContent = `${String(Math.round(maurerDeg)).padStart(3, '0')}°`;
  kEl.textContent = k.toFixed(2);
}

new ResizeObserver(() => {
  layout();
  render(0);
}).observe(hero);
layout();
render(0);

const startNow = performance.now();
function frame(now) {
  render((now - startNow) / 1000);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
