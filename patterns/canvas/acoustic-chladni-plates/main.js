/**
 * Acoustic Chladni plates with thousands of fine sand grains settling along morphing nodal lines.
 *
 * Standing-wave amplitude is evaluated as a smooth acoustic superposition of consecutive
 * eigenmodes (n, m): cos(n·π·x)·cos(m·π·y) - cos(m·π·x)·cos(n·π·y). Particles bounce stochastically
 * in proportion to local vibration amplitude and descend toward zero-amplitude nodal curves in
 * fixed wall-clock sub-steps.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PARTICLE_COUNT = 3600; // fine sand grains on the resonant plate
const MODES = [
  [1, 3, 432],
  [2, 5, 684],
  [3, 4, 816],
  [1, 5, 590],
  [2, 3, 512],
]; // [n, m, displayHz] resonant eigenmodes to morph through
const MODE_PERIOD = 1.85; // seconds per eigenmode transition
const SETTLE_SPEED = 0.032; // nodal gradient convergence step size
const AGITATION = 0.048; // stochastic scatter amplitude at vibrating antinodes
const CENTER_X_RATIO = 0.65; // horizontal plate center on wide viewports
// ---------------------------------------------------------------------------------------------

const PI = Math.PI;
const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const modeEl = document.querySelector('[data-mode]');
const freqEl = document.querySelector('[data-freq]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let cx = 0;
let cy = 0;
let plateHalf = 220;
let lastReal = -1;
let simClock = 0;
let accumulator = 0;
const FIXED_DT = 1 / 60;

// Deterministic PRNG for sand distribution and vibration scatter.
let seed = 314159;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const px = new Float32Array(PARTICLE_COUNT);
const py = new Float32Array(PARTICLE_COUNT);
const pTint = new Uint8Array(PARTICLE_COUNT);

for (let i = 0; i < PARTICLE_COUNT; i++) {
  px[i] = (rand() * 2 - 1) * 0.96;
  py[i] = (rand() * 2 - 1) * 0.96;
  pTint[i] = i % 5 === 0 ? 1 : 0;
}

function chladni(x, y, n, m) {
  return Math.cos(n * PI * x) * Math.cos(m * PI * y) - Math.cos(m * PI * x) * Math.cos(n * PI * y);
}

function modeBlend(clock) {
  const scaled = (clock / MODE_PERIOD) % MODES.length;
  const idxA = Math.floor(scaled);
  const idxB = (idxA + 1) % MODES.length;
  const raw = scaled - idxA;
  // Smoothstep transition between pure eigenmodes so figures hold crisply then morph cleanly.
  const blend = raw < 0.25 ? 0 : raw > 0.85 ? 1 : (raw - 0.25) / 0.6;
  const smooth = blend * blend * (3 - 2 * blend);
  return { a: MODES[idxA], b: MODES[idxB], s: smooth };
}

function stepSand(clock) {
  const { a, b, s } = modeBlend(clock);
  const nA = a[0], mA = a[1];
  const nB = b[0], mB = b[1];
  const invS = 1 - s;
  const eps = 0.008;

  for (let i = 0; i < PARTICLE_COUNT; i++) {
    let x = px[i];
    let y = py[i];

    const f0 = invS * chladni(x, y, nA, mA) + s * chladni(x, y, nB, mB);
    const amp = Math.abs(f0);

    // Finite-difference gradient toward zero nodal contour.
    const fx = (invS * chladni(x + eps, y, nA, mA) + s * chladni(x + eps, y, nB, mB) - f0) / eps;
    const fy = (invS * chladni(x, y + eps, nA, mA) + s * chladni(x, y + eps, nB, mB) - f0) / eps;
    const g2 = fx * fx + fy * fy + 0.6;

    const pull = Math.max(-0.045, Math.min(0.045, (-f0 * SETTLE_SPEED) / Math.sqrt(g2)));
    const jitter = (0.003 + amp * AGITATION);
    x += fx * pull + (rand() * 2 - 1) * jitter;
    y += fy * pull + (rand() * 2 - 1) * jitter;

    if (x < -0.96 || x > 0.96 || y < -0.96 || y > 0.96) {
      x = (rand() * 2 - 1) * 0.94;
      y = (rand() * 2 - 1) * 0.94;
    }

    px[i] = x;
    py[i] = y;
  }
}

// Pre-settle sand onto the initial (1, 3) mode before Frame 0 renders.
for (let k = 0; k < 52; k++) {
  stepSand(0);
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  cx = width >= 900 ? width * CENTER_X_RATIO : width * 0.5;
  cy = height * 0.5;
  plateHalf = Math.max(120, Math.min(width * 0.27, height * 0.39));
}

function render(nowSec) {
  if (lastReal < 0) lastReal = nowSec;
  const elapsed = Math.min(0.4, Math.max(0, nowSec - lastReal));
  lastReal = nowSec;
  accumulator += elapsed;

  let steps = 0;
  while (accumulator >= FIXED_DT && steps < 14) {
    simClock += FIXED_DT;
    stepSand(simClock);
    accumulator -= FIXED_DT;
    steps++;
  }

  const { a, b, s } = modeBlend(simClock);
  if (modeEl) {
    const active = s < 0.5 ? a : b;
    modeEl.textContent = `(${active[0]}, ${active[1]})`;
  }
  if (freqEl) {
    const hz = Math.round(a[2] + (b[2] - a[2]) * s);
    freqEl.textContent = `${hz} Hz`;
  }

  // Archival parchment backdrop.
  ctx.fillStyle = '#ece5d8';
  ctx.fillRect(0, 0, width, height);

  const left = cx - plateHalf;
  const top = cy - plateHalf;
  const size = plateHalf * 2;

  // Resonant plate soft elevation shadow & brushed ivory-brass surface.
  ctx.save();
  ctx.shadowColor = 'rgba(32, 24, 14, 0.14)';
  ctx.shadowBlur = 36;
  ctx.shadowOffsetY = 14;
  ctx.fillStyle = '#f8f3e9';
  ctx.fillRect(left, top, size, size);
  ctx.restore();

  // Crisp double plate bezel and fine axis ticks.
  ctx.strokeStyle = 'rgba(42, 34, 24, 0.24)';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(left + 0.5, top + 0.5, size - 1, size - 1);

  ctx.strokeStyle = 'rgba(158, 83, 32, 0.18)';
  ctx.lineWidth = 1;
  ctx.strokeRect(left + 10.5, top + 10.5, size - 21, size - 21);

  // Subtle acoustic crosshairs and transducer center ring.
  ctx.strokeStyle = 'rgba(42, 34, 24, 0.08)';
  ctx.beginPath();
  ctx.moveTo(cx, top + 14);
  ctx.lineTo(cx, top + size - 14);
  ctx.moveTo(left + 14, cy);
  ctx.lineTo(left + size - 14, cy);
  ctx.stroke();

  // Corner mounting rivets.
  ctx.fillStyle = '#b48758';
  const rivet = 16;
  const corners = [
    [left + rivet, top + rivet],
    [left + size - rivet, top + rivet],
    [left + rivet, top + size - rivet],
    [left + size - rivet, top + size - rivet],
  ];
  for (let i = 0; i < corners.length; i++) {
    ctx.beginPath();
    ctx.arc(corners[i][0], corners[i][1], 2.5, 0, PI * 2);
    ctx.fill();
  }

  // Draw fine iron-sand grains batched by tint using fast fillRect calls.
  const inner = plateHalf * 0.92;
  ctx.fillStyle = 'rgba(26, 22, 18, 0.78)';
  for (let i = 0; i < PARTICLE_COUNT; i++) {
    if (pTint[i] !== 0) continue;
    ctx.fillRect(cx + px[i] * inner - 1.1, cy + py[i] * inner - 1.1, 2.2, 2.2);
  }
  ctx.fillStyle = 'rgba(148, 76, 30, 0.72)';
  for (let i = 0; i < PARTICLE_COUNT; i++) {
    if (pTint[i] !== 1) continue;
    ctx.fillRect(cx + px[i] * inner - 1.2, cy + py[i] * inner - 1.2, 2.4, 2.4);
  }

  // Central brass transducer mounting nut.
  ctx.fillStyle = '#c89b68';
  ctx.beginPath();
  ctx.arc(cx, cy, 4.5, 0, PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(25, 22, 18, 0.45)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

new ResizeObserver(layout).observe(hero);
layout();
render(0);

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
