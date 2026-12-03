/**
 * Wave String Harmonics.
 * Five stacked vibrating strings oscillate at the 1st through 5th standing-wave overtones
 * (y = A * sin(n * pi * u) * cos(omega_n * t)), with translucent harmonic envelopes and
 * glowing nodal markers at each zero-crossing.
 */

// --- Tunables ---------------------------------------------------------------------------------
const HARMONIC_COUNT = 5; // number of stacked harmonic strings (1..5)
const BASE_OMEGA = 2.4; // fundamental oscillation speed in rad/s
const SEGMENTS = 160; // horizontal curve segments per string
const AMP_RATIO = 0.044; // peak displacement relative to viewport height
const STRING_COLORS = ['#f4b860', '#f79256', '#e86f7c', '#9c89ff', '#5ad8ff'];
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1280;
let height = 720;
const startTime = performance.now();

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function render(nowMs) {
  const t = (nowMs - startTime) / 1000 + 0.2;
  const x0 = Math.max(width * 0.21, 220);
  const x1 = width * 0.94;
  const span = Math.max(160, x1 - x0);
  const topY = height * 0.305;
  const botY = height * 0.875;
  const amp = height * AMP_RATIO;

  ctx.fillStyle = '#0c0b0e';
  ctx.fillRect(0, 0, width, height);

  // Nut and bridge vertical guide rails
  ctx.strokeStyle = 'rgba(244, 239, 230, 0.14)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x0 + 0.5, topY - amp * 1.1);
  ctx.lineTo(x0 + 0.5, botY + amp * 1.1);
  ctx.moveTo(x1 + 0.5, topY - amp * 1.1);
  ctx.lineTo(x1 + 0.5, botY + amp * 1.1);
  ctx.stroke();

  for (let i = 0; i < HARMONIC_COUNT; i++) {
    const n = i + 1;
    const cy = topY + (i / (HARMONIC_COUNT - 1)) * (botY - topY);
    const color = STRING_COLORS[i % STRING_COLORS.length];
    const localAmp = amp * (1 - i * 0.06);
    const phase = Math.cos(t * BASE_OMEGA * (0.85 + n * 0.42) + i * 0.7);

    // Subtle rest-line axis
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x0, cy + 0.5);
    ctx.lineTo(x1, cy + 0.5);
    ctx.stroke();

    // Standing-wave envelope fill (upper & lower lobes)
    ctx.beginPath();
    for (let s = 0; s <= SEGMENTS; s++) {
      const u = s / SEGMENTS;
      const x = x0 + u * span;
      const env = Math.abs(Math.sin(n * Math.PI * u)) * localAmp;
      if (s === 0) ctx.moveTo(x, cy - env);
      else ctx.lineTo(x, cy - env);
    }
    for (let s = SEGMENTS; s >= 0; s--) {
      const u = s / SEGMENTS;
      const x = x0 + u * span;
      const env = Math.abs(Math.sin(n * Math.PI * u)) * localAmp;
      ctx.lineTo(x, cy + env);
    }
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.09;
    ctx.fill();

    // Secondary ghost anti-phase curve for acoustic vibration blur
    ctx.beginPath();
    for (let s = 0; s <= SEGMENTS; s++) {
      const u = s / SEGMENTS;
      const x = x0 + u * span;
      const y = cy - Math.sin(n * Math.PI * u) * localAmp * phase * 0.65;
      if (s === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.25;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Primary vibrating string (glow + crisp metallic core)
    ctx.beginPath();
    for (let s = 0; s <= SEGMENTS; s++) {
      const u = s / SEGMENTS;
      const x = x0 + u * span;
      const y = cy + Math.sin(n * Math.PI * u) * localAmp * phase;
      if (s === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.28;
    ctx.lineWidth = 7;
    ctx.stroke();

    ctx.globalAlpha = 0.98;
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Glowing stationary nodes along the string (k = 0..n)
    for (let k = 0; k <= n; k++) {
      const nx = x0 + (k / n) * span;
      const interior = k > 0 && k < n;

      ctx.fillStyle = color;
      ctx.globalAlpha = interior ? 0.34 : 0.22;
      ctx.beginPath();
      ctx.arc(nx, cy, interior ? 10 : 7, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = interior ? '#ffffff' : color;
      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.arc(nx, cy, interior ? 4 : 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

new ResizeObserver(layout).observe(hero);
layout();
render(performance.now());

function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
