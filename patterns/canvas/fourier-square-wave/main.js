/**
 * Fourier Square Wave.
 * Nested odd-harmonic epicycles (n = 1, 3, 5, ..., 2N-1) rotate around a shared carrier and
 * project their summed vertical displacement onto a traveling oscilloscope trace on the right.
 * Every sample of the trace is evaluated analytically from wall-clock time so the wave is
 * already populated at frame 0 and remains smooth at any frame rate.
 */

// --- Tunables ---------------------------------------------------------------------------------
const HARMONICS = 7; // number of odd terms (1, 3, 5, 7, 9, 11, 13)
const ANGULAR_SPEED = 1.9; // radians per second for the fundamental harmonic
const WAVE_SAMPLES = 220; // points along the right-hand oscilloscope trace
const WAVE_CYCLES = 2.25; // full cycles visible across the oscilloscope window
const BASE_RADIUS_RATIO = 0.21; // fundamental circle radius relative to viewport height
const WARMUP_PHASE = 0.55; // initial phase offset in radians
const COLORS = {
  bg: '#080c12',
  grid: 'rgba(104, 148, 196, 0.09)',
  axis: 'rgba(130, 175, 224, 0.24)',
  ideal: 'rgba(255, 184, 77, 0.18)',
  orbit: 'rgba(255, 184, 77, 0.34)',
  arm: '#ffd280',
  joint: '#ffb84d',
  beam: 'rgba(76, 224, 255, 0.55)',
  wave: '#4ce0ff',
  waveGlow: 'rgba(76, 224, 255, 0.28)',
};
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const phaseEl = document.querySelector('[data-phase]');
const ampEl = document.querySelector('[data-amp]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
const startTime = performance.now();

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function evalFourierY(phase, baseR) {
  let y = 0;
  for (let i = 0; i < HARMONICS; i++) {
    const n = i * 2 + 1;
    const r = (baseR * (4 / Math.PI)) / n;
    y += r * Math.sin(n * phase);
  }
  return y;
}

function render(nowMs) {
  const elapsed = (nowMs - startTime) / 1000;
  const phase = WARMUP_PHASE + elapsed * ANGULAR_SPEED;
  const cx = width * 0.29;
  const cy = height * 0.57;
  const baseR = Math.min(width * 0.145, height * BASE_RADIUS_RATIO);
  const waveStart = width * 0.51;
  const waveEnd = width * 0.95;
  const waveW = Math.max(120, waveEnd - waveStart);

  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(0, 0, width, height);

  // Subtle oscilloscope grid
  const step = Math.max(32, Math.round(height / 14));
  ctx.strokeStyle = COLORS.grid;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = step; x < width; x += step) {
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, height);
  }
  for (let y = step; y < height; y += step) {
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(width, y + 0.5);
  }
  ctx.stroke();

  // Horizontal center axis & oscilloscope divider
  ctx.strokeStyle = COLORS.axis;
  ctx.beginPath();
  ctx.moveTo(width * 0.05, cy + 0.5);
  ctx.lineTo(waveEnd, cy + 0.5);
  ctx.moveTo(waveStart + 0.5, height * 0.24);
  ctx.lineTo(waveStart + 0.5, height * 0.88);
  ctx.stroke();

  // Ideal square-wave reference ghost
  ctx.strokeStyle = COLORS.ideal;
  ctx.lineWidth = 1.25;
  ctx.setLineDash([5, 6]);
  ctx.beginPath();
  for (let s = 0; s <= WAVE_SAMPLES; s++) {
    const u = s / WAVE_SAMPLES;
    const x = waveStart + u * waveW;
    const samplePhase = phase - u * WAVE_CYCLES * Math.PI * 2;
    const ideal = Math.sin(samplePhase) >= 0 ? baseR : -baseR;
    if (s === 0) ctx.moveTo(x, cy + ideal);
    else ctx.lineTo(x, cy + ideal);
  }
  ctx.stroke();
  ctx.setLineDash([]);

  // Nested epicycles
  let x = cx;
  let y = cy;
  for (let i = 0; i < HARMONICS; i++) {
    const n = i * 2 + 1;
    const r = (baseR * (4 / Math.PI)) / n;
    const nextX = x + r * Math.cos(n * phase);
    const nextY = y + r * Math.sin(n * phase);

    ctx.strokeStyle = COLORS.orbit;
    ctx.lineWidth = i === 0 ? 1.5 : 1;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = COLORS.arm;
    ctx.lineWidth = i === 0 ? 2 : 1.3;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(nextX, nextY);
    ctx.stroke();

    ctx.fillStyle = COLORS.joint;
    ctx.beginPath();
    ctx.arc(x, y, i === 0 ? 3.5 : 2.2, 0, Math.PI * 2);
    ctx.fill();

    x = nextX;
    y = nextY;
  }

  // Projection connector from epicycle tip to trace head
  ctx.strokeStyle = COLORS.beam;
  ctx.lineWidth = 1.4;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(waveStart, y);
  ctx.stroke();
  ctx.setLineDash([]);

  // Oscilloscope trace (glow pass + crisp core)
  ctx.beginPath();
  for (let s = 0; s <= WAVE_SAMPLES; s++) {
    const u = s / WAVE_SAMPLES;
    const wx = waveStart + u * waveW;
    const wy = cy + evalFourierY(phase - u * WAVE_CYCLES * Math.PI * 2, baseR);
    if (s === 0) ctx.moveTo(wx, wy);
    else ctx.lineTo(wx, wy);
  }
  ctx.strokeStyle = COLORS.waveGlow;
  ctx.lineWidth = 8;
  ctx.lineJoin = 'round';
  ctx.stroke();

  ctx.strokeStyle = COLORS.wave;
  ctx.lineWidth = 2.4;
  ctx.stroke();

  // Luminous tracer heads
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(x, y, 4.5, 0, Math.PI * 2);
  ctx.arc(waveStart, y, 5, 0, Math.PI * 2);
  ctx.fill();

  const deg = Math.round(((phase * 180) / Math.PI) % 360);
  const normAmp = -((y - cy) / Math.max(1, baseR));
  phaseEl.textContent = `${String(deg).padStart(3, '0')}°`;
  ampEl.textContent = `${normAmp >= 0 ? '+' : ''}${normAmp.toFixed(2)}`;
}

new ResizeObserver(layout).observe(hero);
layout();
render(performance.now());

function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
