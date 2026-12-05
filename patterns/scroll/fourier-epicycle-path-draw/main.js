/**
 * Fourier epicycles drawing a square wave. A chain of circles spins on each other's tips;
 * scroll advances the phase, the arm tip traces the partial sum of the square-wave Fourier
 * series, and the wave it has drawn so far stretches across the stage. Everything on the
 * canvas is a pure function of scroll progress, so the frame is exact wherever the scroll
 * lands and reversing the scroll un-draws the wave.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const BASE_RADIUS = 90; // px radius of the first (fundamental) circle
const HARMONICS = [1, 3, 5, 7]; // odd multiples only: the square-wave series
const PIVOT_X = 230; // px where the apparatus pivots
const CENTER_Y = 380; // px of the wave's midline
const PERIODS = 2.5; // fundamental periods drawn across the plot by full scroll
const PLOT_RIGHT = 1060; // px where the wave ends
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

// Amplitudes of the series: 4A/(k·π) with A the ideal square amplitude.
const IDEAL_AMP = (4 / Math.PI) * BASE_RADIUS;
const components = HARMONICS.map((k) => ({ k, a: (4 * BASE_RADIUS) / (k * Math.PI) }));
const sumAt = (tau) => components.reduce((s, c) => s + c.a * Math.sin(c.k * tau), 0);

const PLOT_LEFT = PIVOT_X;
const PLOT_SPAN = PLOT_RIGHT - PIVOT_X;
const TAU_MAX = PERIODS * Math.PI * 2;
const PX_PER_RAD = PLOT_SPAN / TAU_MAX;
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';

let width = 1;
let height = 1;
let progress = 0;

function resize() {
  width = Math.max(1, window.innerWidth);
  height = Math.max(1, window.innerHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  draw(progress);
}

function draw(p) {
  progress = p;
  const tauMax = p * TAU_MAX;
  const tipX = PIVOT_X + tauMax * PX_PER_RAD;

  ctx.fillStyle = '#0a0e14';
  ctx.fillRect(0, 0, width, height);

  // Midline and the dashed ideal square wave the series is converging to.
  ctx.strokeStyle = 'rgba(232, 237, 244, 0.07)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(PIVOT_X, CENTER_Y);
  ctx.lineTo(PLOT_RIGHT, CENTER_Y);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(125, 150, 185, 0.28)';
  ctx.setLineDash([6, 7]);
  ctx.beginPath();
  let level = 1;
  ctx.moveTo(PIVOT_X, CENTER_Y - level * IDEAL_AMP);
  for (let m = 1; m * Math.PI <= TAU_MAX + 0.001; m++) {
    const x = PIVOT_X + m * Math.PI * PX_PER_RAD;
    ctx.lineTo(x, CENTER_Y - level * IDEAL_AMP);
    level = -level;
    ctx.lineTo(x, CENTER_Y - level * IDEAL_AMP);
  }
  const endX = PIVOT_X + TAU_MAX * PX_PER_RAD;
  ctx.lineTo(endX, CENTER_Y - level * IDEAL_AMP);
  ctx.stroke();
  ctx.setLineDash([]);

  // The wave drawn so far: the partial sum sampled up to the current phase.
  const steps = Math.max(2, Math.round(160 * p) + 2);
  ctx.strokeStyle = '#7fd4ff';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  for (let i = 0; i <= steps; i++) {
    const tau = (tauMax * i) / steps;
    const x = PIVOT_X + tau * PX_PER_RAD;
    const y = CENTER_Y - sumAt(tau);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  // A warm, thicker tail near the pen so the freshest part of the stroke reads.
  const tailTau = Math.max(0, tauMax - Math.PI * 0.35);
  ctx.strokeStyle = 'rgba(255, 200, 87, 0.9)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let i = 0; i <= 40; i++) {
    const tau = tailTau + ((tauMax - tailTau) * i) / 40;
    const x = PIVOT_X + tau * PX_PER_RAD;
    const y = CENTER_Y - sumAt(tau);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  // The epicycle chain: each circle rides on the tip of the previous arm.
  let cx = PIVOT_X;
  let cy = CENTER_Y;
  ctx.lineWidth = 1;
  for (const c of components) {
    ctx.strokeStyle = 'rgba(127, 212, 255, 0.38)';
    ctx.beginPath();
    ctx.arc(cx, cy, c.a, 0, Math.PI * 2);
    ctx.stroke();

    const theta = c.k * tauMax;
    const nx = cx + c.a * Math.cos(theta);
    const ny = cy - c.a * Math.sin(theta);
    ctx.strokeStyle = 'rgba(255, 200, 87, 0.75)';
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(nx, ny);
    ctx.stroke();
    ctx.fillStyle = 'rgba(232, 237, 244, 0.85)';
    ctx.beginPath();
    ctx.arc(cx, cy, 2.2, 0, Math.PI * 2);
    ctx.fill();
    cx = nx;
    cy = ny;
  }

  // The pen.
  ctx.save();
  ctx.shadowColor = 'rgba(255, 200, 87, 0.9)';
  ctx.shadowBlur = 12;
  ctx.fillStyle = '#ffc857';
  ctx.beginPath();
  ctx.arc(cx, cy, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Readout column: the series, and where the pen is right now.
  const rx = 1092;
  let ry = 208;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#6d7d92';
  ctx.font = `500 11px ${MONO}`;
  ctx.fillText('S Q U A R E   W A V E', rx, ry);
  ry += 12;
  ctx.fillStyle = 'rgba(125, 150, 185, 0.4)';
  ctx.fillRect(rx, ry, 156, 1);
  ry += 26;
  ctx.font = `400 13px ${MONO}`;
  for (const c of components) {
    ctx.fillStyle = '#9fb3c8';
    ctx.fillText(`k = ${c.k}`, rx, ry);
    ctx.fillStyle = '#e8edf4';
    ctx.fillText(`A = ${c.a.toFixed(1)}`, rx + 84, ry);
    ry += 24;
  }
  ry += 6;
  ctx.fillStyle = 'rgba(125, 150, 185, 0.4)';
  ctx.fillRect(rx, ry, 156, 1);
  ry += 26;
  const thetaDeg = Math.round(((tauMax % (Math.PI * 2)) / (Math.PI * 2)) * 360);
  const tipY = Math.round(sumAt(tauMax)); // px above the midline, positive = up
  ctx.fillStyle = '#ffc857';
  ctx.fillText(`θ = ${String(thetaDeg).padStart(3, '0')}°`, rx, ry);
  ry += 24;
  ctx.fillStyle = '#9fb3c8';
  ctx.fillText(`tip y = ${tipY >= 0 ? '+' : ''}${tipY} px`, rx, ry);
  ry += 24;
  ctx.fillText(`wave drawn ${Math.round(p * 100)}%`, rx, ry);
}

ScrollTrigger.create({
  trigger: '.track',
  start: 'top top',
  end: 'bottom bottom',
  scrub: true,
  onUpdate(self) {
    draw(self.progress);
  },
});

window.addEventListener('resize', resize);
resize();
