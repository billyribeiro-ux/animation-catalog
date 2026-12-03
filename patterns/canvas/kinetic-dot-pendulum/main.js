/**
 * Kinetic dot pendulum. Twenty horizontally arrayed glowing orbs trace vertical sine waves
 * at linearly staggered frequencies (like a physical pendulum-wave sculpture), linked by
 * smooth quadratic echo ribbons and pre-baked incandescent glow sprites.
 */

// --- Tunables ---------------------------------------------------------------------------------
const DOT_COUNT = 20; // number of staggered pendulum oscillators
const BASE_FREQ = 0.44; // frequency of the leftmost dot in Hz
const FREQ_STEP = 0.036; // frequency increment per dot in Hz
const AMPLITUDE_RATIO = 0.235; // vertical wave amplitude as a fraction of viewport height
const WARMUP = 2.6; // initial phase time in seconds so frame 0 opens on a full wave
const ECHO_COUNT = 3; // trailing phase-echo ribbons behind the live curve
const ECHO_STEP = 0.055; // seconds between consecutive echo ribbons
const DOT_RADIUS = 8.5; // core orb radius in pixels
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const clockEl = document.querySelector('[data-clock]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const TWO_PI = Math.PI * 2;

// Pre-bake 4 warm incandescent glow sprites across the amber-to-coral harmonic ramp.
function makeOrbSprite(inner, mid, outer) {
  const size = 96;
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const g = off.getContext('2d');
  const c = size / 2;
  const grad = g.createRadialGradient(c, c, 0, c, c, c);
  grad.addColorStop(0, inner);
  grad.addColorStop(0.22, mid);
  grad.addColorStop(0.58, outer);
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return off;
}

const ORB_SPRITES = [
  makeOrbSprite('rgba(255, 250, 232, 1)', 'rgba(255, 206, 98, 0.85)', 'rgba(255, 166, 48, 0.22)'),
  makeOrbSprite('rgba(255, 246, 224, 1)', 'rgba(255, 174, 72, 0.85)', 'rgba(255, 126, 46, 0.22)'),
  makeOrbSprite('rgba(255, 240, 222, 1)', 'rgba(255, 134, 76, 0.85)', 'rgba(242, 82, 54, 0.22)'),
  makeOrbSprite('rgba(255, 238, 232, 1)', 'rgba(255, 102, 108, 0.85)', 'rgba(218, 56, 86, 0.22)'),
];

// Reusable coordinate buffers (zero allocations per frame).
const xs = new Float32Array(DOT_COUNT);
const ys = new Float32Array(DOT_COUNT);
const vels = new Float32Array(DOT_COUNT);

let width = 1280;
let height = 720;
let centerY = 430;
let amplitude = 165;
let bgGrad = null;
let ribbonGrad = null;

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  centerY = height * 0.59;
  amplitude = height * AMPLITUDE_RATIO;
  const marginX = width * 0.085;
  const span = width - marginX * 2;
  for (let i = 0; i < DOT_COUNT; i++) {
    xs[i] = marginX + (span * i) / (DOT_COUNT - 1);
  }

  bgGrad = ctx.createRadialGradient(width * 0.5, centerY, 0, width * 0.5, centerY, Math.max(width, height) * 0.72);
  bgGrad.addColorStop(0, '#1c1410');
  bgGrad.addColorStop(0.65, '#110d0a');
  bgGrad.addColorStop(1, '#0b0807');

  ribbonGrad = ctx.createLinearGradient(marginX, 0, width - marginX, 0);
  ribbonGrad.addColorStop(0, '#ffd06b');
  ribbonGrad.addColorStop(0.45, '#ff9c54');
  ribbonGrad.addColorStop(1, '#ff5f74');
}

function sampleWave(time) {
  for (let i = 0; i < DOT_COUNT; i++) {
    const omega = TWO_PI * (BASE_FREQ + i * FREQ_STEP);
    const phase = omega * time;
    ys[i] = centerY + Math.sin(phase) * amplitude;
    vels[i] = Math.cos(phase);
  }
}

function traceSmoothCurve() {
  ctx.beginPath();
  ctx.moveTo(xs[0], ys[0]);
  for (let i = 0; i < DOT_COUNT - 1; i++) {
    const mx = (xs[i] + xs[i + 1]) * 0.5;
    const my = (ys[i] + ys[i + 1]) * 0.5;
    ctx.quadraticCurveTo(xs[i], ys[i], mx, my);
  }
  ctx.lineTo(xs[DOT_COUNT - 1], ys[DOT_COUNT - 1]);
}

const startTime = performance.now();

function render(elapsed) {
  const simTime = elapsed + WARMUP;

  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // Equilibrium centerline and subtle vertical guide rails for all 20 oscillators.
  ctx.strokeStyle = 'rgba(255, 224, 184, 0.1)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(xs[0] - 24, centerY);
  ctx.lineTo(xs[DOT_COUNT - 1] + 24, centerY);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 214, 168, 0.08)';
  ctx.beginPath();
  for (let i = 0; i < DOT_COUNT; i++) {
    ctx.moveTo(xs[i], centerY - amplitude - 14);
    ctx.lineTo(xs[i], centerY + amplitude + 14);
  }
  ctx.stroke();

  // Tiny brass rail end-caps.
  ctx.fillStyle = 'rgba(255, 206, 148, 0.24)';
  for (let i = 0; i < DOT_COUNT; i++) {
    ctx.fillRect(xs[i] - 2, centerY - amplitude - 15, 4, 2);
    ctx.fillRect(xs[i] - 2, centerY + amplitude + 13, 4, 2);
  }

  // Trailing phase-echo ribbons give silk-like depth to the living wave ribbon.
  for (let e = ECHO_COUNT; e >= 1; e--) {
    sampleWave(simTime - e * ECHO_STEP);
    const fade = (ECHO_COUNT + 1 - e) / (ECHO_COUNT + 1);
    traceSmoothCurve();
    ctx.strokeStyle = ribbonGrad;
    ctx.globalAlpha = fade * 0.28;
    ctx.lineWidth = 1.6 + fade * 1.4;
    ctx.stroke();
  }

  // Live wave ribbon: translucent area wash toward equilibrium + luminous core spline.
  sampleWave(simTime);
  ctx.globalAlpha = 0.11;
  traceSmoothCurve();
  ctx.lineTo(xs[DOT_COUNT - 1], centerY);
  ctx.lineTo(xs[0], centerY);
  ctx.closePath();
  ctx.fillStyle = ribbonGrad;
  ctx.fill();

  ctx.globalAlpha = 0.24;
  traceSmoothCurve();
  ctx.strokeStyle = ribbonGrad;
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.stroke();

  ctx.globalAlpha = 0.92;
  traceSmoothCurve();
  ctx.strokeStyle = ribbonGrad;
  ctx.lineWidth = 2.4;
  ctx.stroke();

  // Subtle vertical kinetic streaks connecting each orb back along its instantaneous travel.
  ctx.lineWidth = 2.2;
  for (let i = 0; i < DOT_COUNT; i++) {
    const streak = vels[i] * 38;
    ctx.beginPath();
    ctx.moveTo(xs[i], ys[i]);
    ctx.lineTo(xs[i], ys[i] - streak);
    ctx.strokeStyle = 'rgba(255, 212, 144, 0.34)';
    ctx.globalAlpha = 0.25 + Math.abs(vels[i]) * 0.55;
    ctx.stroke();
  }

  // Twenty glowing orbs blitted from pre-baked radial sprites.
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < DOT_COUNT; i++) {
    const spriteIdx = Math.min(ORB_SPRITES.length - 1, Math.floor((i / DOT_COUNT) * ORB_SPRITES.length));
    const kinetic = Math.abs(vels[i]);
    const glowSize = (DOT_RADIUS * 6.4) * (0.9 + kinetic * 0.28);
    ctx.globalAlpha = 0.8 + kinetic * 0.2;
    ctx.drawImage(ORB_SPRITES[spriteIdx], xs[i] - glowSize * 0.5, ys[i] - glowSize * 0.5, glowSize, glowSize);
  }

  // Crisp incandescent dot cores.
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#fff9eb';
  for (let i = 0; i < DOT_COUNT; i++) {
    const r = DOT_RADIUS * (0.72 + Math.abs(vels[i]) * 0.16);
    ctx.beginPath();
    ctx.arc(xs[i], ys[i], r, 0, TWO_PI);
    ctx.fill();
  }

  clockEl.textContent = `${simTime.toFixed(2).padStart(5, '0')} s`;
}

new ResizeObserver(layout).observe(hero);
layout();
render(0);

function frame(now) {
  render((now - startTime) / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
