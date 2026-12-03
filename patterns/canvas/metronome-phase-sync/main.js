/**
 * Twelve oscillating pendulum bars along a clean horizontal rail, stepped in frequency so
 * they drift in and out of phase synchronization (unison -> traveling wave -> anti-phase -> unison).
 * Pure function of wall-clock time so every captured frame cleanly reflects real motion.
 */

// --- Tunables ---------------------------------------------------------------------------------
const COUNT = 12; // number of pendulum bars along the rail
const BASE_FREQ = 0.62; // Hz frequency of the first pendulum
const FREQ_STEP = 0.06; // Hz frequency increment per adjacent pendulum
const MAX_ANGLE = 0.48; // radians peak swing amplitude (~28 deg)
const WARMUP = 1.6; // seconds offset so initial frame already shows dynamic wave drift
const BG = '#f6f4ef'; // warm studio alabaster background
const INK = '#16181e'; // pendulum arm and rail ink
const COBALT = '#2250e6'; // active phase highlight
const VERMILION = '#e04826'; // zero-crossing beat accent
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const barFill = document.querySelector('[data-bar]');
const coherenceEl = document.querySelector('[data-coherence]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1280;
let height = 720;

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function render(nowSec) {
  const t = nowSec + WARMUP;
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, width, height);

  const marginX = Math.max(136, width * 0.125);
  const railY = height * 0.36;
  const railStart = marginX;
  const railEnd = width - marginX;
  const span = railEnd - railStart;
  const stepX = span / (COUNT - 1);
  const baseLen = Math.min(height * 0.38, 250);

  // Subtle architectural reference grid behind the pendulums
  ctx.strokeStyle = 'rgba(22, 24, 30, 0.055)';
  ctx.lineWidth = 1;
  for (let i = 0; i < COUNT; i++) {
    const px = railStart + i * stepX;
    ctx.beginPath();
    ctx.moveTo(px, railY - 36);
    ctx.lineTo(px, railY + baseLen + 56);
    ctx.stroke();
  }

  // Horizontal mounting rail
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(railStart - 22, railY);
  ctx.lineTo(railEnd + 22, railY);
  ctx.stroke();

  // Compute pendulum states & Kuramoto-like phase coherence order parameter
  let sumCos = 0;
  let sumSin = 0;
  const bobsX = new Float32Array(COUNT);
  const bobsY = new Float32Array(COUNT);

  for (let i = 0; i < COUNT; i++) {
    const px = railStart + i * stepX;
    const freq = BASE_FREQ + i * FREQ_STEP;
    const phase = Math.PI * 2 * freq * t;
    const angle = Math.sin(phase) * MAX_ANGLE;
    // Slight stepped length visually echoes the stepped harmonic frequency
    const len = baseLen * (1.0 - i * 0.022);

    sumCos += Math.cos(phase);
    sumSin += Math.sin(phase);

    const bx = px + Math.sin(angle) * len;
    const by = railY + Math.cos(angle) * len;
    bobsX[i] = bx;
    bobsY[i] = by;

    // Ghost sweep track arc
    ctx.strokeStyle = 'rgba(22, 24, 30, 0.1)';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.arc(px, railY, len, Math.PI * 0.5 - MAX_ANGLE, Math.PI * 0.5 + MAX_ANGLE);
    ctx.stroke();

    // Active swept arc from vertical center to current bob angle
    const a0 = Math.PI * 0.5;
    const a1 = Math.PI * 0.5 - angle;
    ctx.strokeStyle = 'rgba(34, 80, 230, 0.34)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(px, railY, len, Math.min(a0, a1), Math.max(a0, a1));
    ctx.stroke();

    // Counterweight stub above rail
    const stub = 22;
    const sx = px - Math.sin(angle) * stub;
    const sy = railY - Math.cos(angle) * stub;

    // Pendulum bar
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(bx, by);
    ctx.stroke();

    // Pivot pin on rail
    ctx.fillStyle = BG;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(px, railY, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Zero-crossing beat glow when pendulum passes near vertical
    const nearZero = Math.max(0, 1 - Math.abs(angle) / 0.2);
    const bobR = 11 + nearZero * 3.5;

    if (nearZero > 0.05) {
      ctx.fillStyle = `rgba(224, 72, 38, ${(nearZero * 0.24).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(bx, by, bobR + 12 * nearZero, 0, Math.PI * 2);
      ctx.fill();
    }

    // Weighted bob
    ctx.fillStyle = nearZero > 0.35 ? VERMILION : i % 2 === 0 ? INK : COBALT;
    ctx.beginPath();
    ctx.arc(bx, by, bobR, 0, Math.PI * 2);
    ctx.fill();

    // Crisp center dot on bob
    ctx.fillStyle = BG;
    ctx.beginPath();
    ctx.arc(bx, by, 2.5, 0, Math.PI * 2);
    ctx.fill();

    // Frequency index tick label above rail
    ctx.fillStyle = 'rgba(22, 24, 30, 0.45)';
    ctx.font = '500 10px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(String(i + 1).padStart(2, '0'), px, railY - 34);
  }

  // Flowing phase-envelope spline connecting all twelve bob centers
  ctx.strokeStyle = 'rgba(224, 72, 38, 0.58)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(bobsX[0], bobsY[0]);
  for (let i = 1; i < COUNT - 1; i++) {
    const xc = (bobsX[i] + bobsX[i + 1]) * 0.5;
    const yc = (bobsY[i] + bobsY[i + 1]) * 0.5;
    ctx.quadraticCurveTo(bobsX[i], bobsY[i], xc, yc);
  }
  ctx.lineTo(bobsX[COUNT - 1], bobsY[COUNT - 1]);
  ctx.stroke();

  // Order parameter R in [0..1]
  const coherence = Math.hypot(sumCos, sumSin) / COUNT;
  barFill.style.transform = `scaleX(${Math.max(0.03, coherence).toFixed(3)})`;
  coherenceEl.textContent = coherence.toFixed(2);
}

new ResizeObserver(layout).observe(hero);
layout();
render(0);

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
