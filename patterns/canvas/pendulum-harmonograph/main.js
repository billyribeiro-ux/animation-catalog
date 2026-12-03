/**
 * Pendulum Harmonograph.
 *
 * A dual-pendulum damped harmonograph traces delicate glowing geometric ellipses that
 * precess in phase and decay exponentially inward toward the origin, accompanied by
 * coupled orthogonal pendulum gimbal arms and a luminous tracing nib.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FREQ_X = 2.046; // X-axis pendulum angular frequency (detuned for elliptical precession)
const FREQ_Y = 2.0; // Y-axis pendulum angular frequency
const DAMPING = 0.021; // exponential amplitude decay constant per unit trace parameter
const SAMPLES = 1360; // total curve samples along the decaying elliptical figure
const TRACE_PERIOD = 8.8; // seconds for the active stylus to spiral from mid-envelope to core
const PHASE_DRIFT = 0.38; // slow precession rate of the pendulum phase offset in rad/s
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const phaseEl = document.querySelector('[data-phase]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

// Pre-rendered warm champagne-gold glow sprite for the active drawing stylus.
const nibGlow = document.createElement('canvas');
nibGlow.width = 64;
nibGlow.height = 64;
const nCtx = nibGlow.getContext('2d');
const nGrad = nCtx.createRadialGradient(32, 32, 1, 32, 32, 32);
nGrad.addColorStop(0, 'rgba(255, 252, 236, 1)');
nGrad.addColorStop(0.26, 'rgba(248, 202, 118, 0.72)');
nGrad.addColorStop(0.62, 'rgba(232, 116, 82, 0.22)');
nGrad.addColorStop(1, 'rgba(232, 116, 82, 0)');
nCtx.fillStyle = nGrad;
nCtx.fillRect(0, 0, 64, 64);

const ptsX = new Float32Array(SAMPLES + 1);
const ptsY = new Float32Array(SAMPLES + 1);

let width = 1;
let height = 1;
let cx = 0;
let cy = 0;
let amp = 240;
let bgHalo = null;

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  const side = width >= 900;
  cx = side ? width * 0.65 : width * 0.5;
  cy = side ? height * 0.51 : height * 0.57;
  amp = Math.min(width * (side ? 0.3 : 0.41), height * 0.39);

  bgHalo = ctx.createRadialGradient(cx, cy, amp * 0.04, cx, cy, amp * 1.4);
  bgHalo.addColorStop(0, 'rgba(122, 82, 46, 0.16)');
  bgHalo.addColorStop(0.55, 'rgba(42, 28, 36, 0.08)');
  bgHalo.addColorStop(1, 'rgba(10, 9, 14, 0)');
}

function evalHarmonograph(u, phaseY, phaseRot, out) {
  const env = Math.exp(-DAMPING * u);
  const env2 = Math.exp(-DAMPING * 1.15 * u);
  // Primary orthogonal damped pendulums plus subtle coupled harmonic for geometric crispness.
  const nx = env * Math.sin(FREQ_X * u) * 0.86 + env2 * Math.cos(FREQ_Y * 2.005 * u + phaseRot) * 0.14;
  const ny = env * Math.sin(FREQ_Y * u + phaseY) * 0.86 + env2 * Math.sin(FREQ_X * 2.005 * u + phaseRot) * 0.14;
  out.x = cx + nx * amp;
  out.y = cy + ny * amp;
}

const scratch = { x: 0, y: 0 };

function render(now) {
  const t = now + 2.4;
  const phaseY = 0.52 + t * PHASE_DRIFT;
  const phaseRot = t * 0.22;
  const deg = (((phaseY * 180) / Math.PI) % 360 + 360) % 360;
  phaseEl.textContent = `${String(Math.round(deg)).padStart(3, '0')}°`;

  // Continuous inward plotting window: always shows rich outer ellipses (u >= 28) while actively drawing inward to 84.
  const cycle = (t % TRACE_PERIOD) / TRACE_PERIOD;
  const uMax = 30 + cycle * 58;

  // Warm obsidian observatory backdrop.
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#0a090e';
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = bgHalo;
  ctx.fillRect(0, 0, width, height);

  // Fine astronomical plate bezel and crosshairs behind the harmonograph.
  const bezelR = amp * 1.08;
  ctx.strokeStyle = 'rgba(243, 212, 146, 0.12)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, bezelR, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(243, 212, 146, 0.06)';
  ctx.beginPath();
  ctx.moveTo(cx - bezelR - 14, cy);
  ctx.lineTo(cx + bezelR + 14, cy);
  ctx.moveTo(cx, cy - bezelR - 14);
  ctx.lineTo(cx, cy + bezelR + 14);
  ctx.stroke();

  // Bezel degree ticks every 15 degrees.
  ctx.strokeStyle = 'rgba(243, 212, 146, 0.16)';
  ctx.beginPath();
  for (let i = 0; i < 24; i++) {
    const a = (i * Math.PI) / 12;
    const inner = i % 3 === 0 ? bezelR - 8 : bezelR - 4;
    ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
    ctx.lineTo(cx + Math.cos(a) * bezelR, cy + Math.sin(a) * bezelR);
  }
  ctx.stroke();

  // Sample harmonograph trajectory up to uMax.
  for (let i = 0; i <= SAMPLES; i++) {
    const u = (i / SAMPLES) * uMax;
    evalHarmonograph(u, phaseY, phaseRot, scratch);
    ptsX[i] = scratch.x;
    ptsY[i] = scratch.y;
  }

  // Draw decaying ellipses in luminous layered bands from outer champagne-gold to inner rose-ivory.
  const bands = 10;
  const step = Math.floor(SAMPLES / bands);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  for (let b = 0; b < bands; b++) {
    const i0 = b * step;
    const i1 = b === bands - 1 ? SAMPLES : (b + 1) * step;
    const frac = (b + 1) / bands; // 0 = outer earliest ellipse, 1 = innermost newest ellipse

    ctx.beginPath();
    ctx.moveTo(ptsX[i0], ptsY[i0]);
    for (let i = i0 + 1; i <= i1; i++) {
      ctx.lineTo(ptsX[i], ptsY[i]);
    }

    // Soft outer warm copper-amber glow.
    const rGlow = Math.round(245 - frac * 10);
    const gGlow = Math.round(182 - frac * 54);
    const bGlow = Math.round(98 + frac * 42);
    ctx.strokeStyle = `rgba(${rGlow}, ${gGlow}, ${bGlow}, ${(0.07 + frac * 0.13).toFixed(3)})`;
    ctx.lineWidth = 3.6;
    ctx.stroke();

    // Crisp luminous geometric filament line.
    const rCore = Math.round(252);
    const gCore = Math.round(218 + frac * 26);
    const bCore = Math.round(145 + frac * 78);
    ctx.strokeStyle = `rgba(${rCore}, ${gCore}, ${bCore}, ${(0.28 + frac * 0.58).toFixed(3)})`;
    ctx.lineWidth = 1.05 + frac * 0.45;
    ctx.stroke();
  }

  // Active glowing stylus nib at the innermost plotted tip.
  const tipX = ptsX[SAMPLES];
  const tipY = ptsY[SAMPLES];
  ctx.drawImage(nibGlow, tipX - 24, tipY - 24, 48, 48);
  ctx.restore();

  // Dual articulated brass pendulum linkage rods connecting orthogonal pivots to the active stylus.
  const pivotTopX = cx;
  const pivotTopY = cy - bezelR;
  const pivotRightX = cx + bezelR;
  const pivotRightY = cy;

  ctx.save();
  ctx.strokeStyle = 'rgba(243, 206, 134, 0.34)';
  ctx.lineWidth = 1.15;
  ctx.beginPath();
  ctx.moveTo(pivotTopX, pivotTopY);
  ctx.lineTo(tipX, tipY);
  ctx.moveTo(pivotRightX, pivotRightY);
  ctx.lineTo(tipX, tipY);
  ctx.stroke();

  // Brass gimbal pivot pins + luminous nib bead.
  ctx.fillStyle = '#e5bc74';
  for (const [px, py] of [[pivotTopX, pivotTopY], [pivotRightX, pivotRightY]]) {
    ctx.beginPath();
    ctx.arc(px, py, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#fff9e6';
  ctx.beginPath();
  ctx.arc(tipX, tipY, 3.0, 0, Math.PI * 2);
  ctx.fill();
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
