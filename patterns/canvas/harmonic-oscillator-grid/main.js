/**
 * 2D coupled harmonic oscillator grid propagating diagonal energy pulses.
 *
 * Each node in the COLS × ROWS matrix is linked to its four nearest neighbors by Hookean
 * springs plus a light grounding spring. Periodic impulses fire from opposite corners so smooth
 * diagonal wave packets sweep cleanly across the 2.5D projected lattice. Integrated with
 * wall-clock fixed sub-steps so wave speed stays consistent regardless of frame rate.
 */

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 26; // horizontal oscillator count
const ROWS = 16; // vertical oscillator count
const SPRING_K = 68; // neighbor spring coupling stiffness
const GROUND_K = 2.6; // restoring spring to equilibrium plane
const DAMPING = 0.72; // velocity damping coefficient
const PULSE_INTERVAL = 1.65; // seconds between corner impulses
const PULSE_STRENGTH = 2.3; // initial impulse amplitude injected at corners
const LIFT_PX = 34; // vertical visual lift per unit displacement
const WARMUP_SECONDS = 1.15; // seconds pre-simulated before the first frame
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const peakEl = document.querySelector('[data-peak]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const TOTAL = COLS * ROWS;
const u = new Float32Array(TOTAL);
const v = new Float32Array(TOTAL);
const acc = new Float32Array(TOTAL);
const px = new Float32Array(TOTAL);
const py = new Float32Array(TOTAL);
const basePy = new Float32Array(TOTAL);

const FIXED_DT = 1 / 60;
let simClock = 0;
let nextPulseAt = 0;
let pulseIndex = 0;
let lastReal = -1;
let accumulator = 0;
let width = 1;
let height = 1;

function injectCornerPulse(corner) {
  const ox = corner === 0 ? 1 : COLS - 2;
  const oy = corner === 0 ? 1 : ROWS - 2;
  const sign = corner === 0 ? 1 : -1;
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const d2 = (c - ox) * (c - ox) + (r - oy) * (r - oy);
      if (d2 <= 18) {
        const w = Math.exp(-(d2 / 5.5));
        u[r * COLS + c] += sign * PULSE_STRENGTH * w;
        v[r * COLS + c] += sign * PULSE_STRENGTH * 2.4 * w;
      }
    }
  }
}

function stepPhysics(dt) {
  simClock += dt;
  if (simClock >= nextPulseAt) {
    injectCornerPulse(pulseIndex % 2);
    pulseIndex++;
    nextPulseAt += PULSE_INTERVAL;
  }

  for (let r = 0; r < ROWS; r++) {
    const rowOff = r * COLS;
    for (let c = 0; c < COLS; c++) {
      const i = rowOff + c;
      const val = u[i];
      let sum = 0;
      let n = 0;
      if (c > 0) { sum += u[i - 1]; n++; }
      if (c < COLS - 1) { sum += u[i + 1]; n++; }
      if (r > 0) { sum += u[i - COLS]; n++; }
      if (r < ROWS - 1) { sum += u[i + COLS]; n++; }
      const laplacian = sum / n - val;
      acc[i] = SPRING_K * laplacian - GROUND_K * val - DAMPING * v[i];
    }
  }

  for (let i = 0; i < TOTAL; i++) {
    v[i] += acc[i] * dt;
    u[i] += v[i] * dt;
  }
}

// Pre-warm the lattice so Frame 0 captures an energetic diagonal wave mid-flight.
for (let s = 0; s < Math.round(WARMUP_SECONDS / FIXED_DT); s++) {
  stepPhysics(FIXED_DT);
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function render(nowSec) {
  if (lastReal < 0) lastReal = nowSec;
  const elapsed = Math.min(0.45, Math.max(0, nowSec - lastReal));
  lastReal = nowSec;
  accumulator += elapsed;

  let steps = 0;
  while (accumulator >= FIXED_DT && steps < 24) {
    stepPhysics(FIXED_DT);
    accumulator -= FIXED_DT;
    steps++;
  }

  ctx.fillStyle = '#edf0f5';
  ctx.fillRect(0, 0, width, height);

  // Compute 2.5D tilted perspective projection positioned cleanly below the header copy.
  const gridW = Math.min(width * 0.82, 1020);
  const gridH = Math.min(height * 0.48, 360);
  const centerX = width * 0.5;
  const centerY = height * 0.65;
  const liftScale = Math.min(width / 1280, height / 720);

  let maxAbs = 0;
  for (let r = 0; r < ROWS; r++) {
    const ny = r / (ROWS - 1) - 0.5;
    const persp = 0.86 + (ny + 0.5) * 0.28;
    const shearX = -ny * gridW * 0.14;
    for (let c = 0; c < COLS; c++) {
      const nx = c / (COLS - 1) - 0.5;
      const i = r * COLS + c;
      const disp = u[i];
      if (Math.abs(disp) > maxAbs) maxAbs = Math.abs(disp);
      const sx = centerX + nx * gridW * persp + shearX;
      const sy0 = centerY + ny * gridH * (0.9 + ny * 0.12);
      const visualDisp = Math.tanh(disp * 0.72) * 1.55;
      px[i] = sx;
      basePy[i] = sy0;
      py[i] = sy0 - visualDisp * LIFT_PX * liftScale;
    }
  }

  if (peakEl) peakEl.textContent = maxAbs.toFixed(2);

  // Subtle equilibrium base shadow grid.
  ctx.strokeStyle = 'rgba(19, 26, 38, 0.06)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let r = 0; r < ROWS; r += 3) {
    const start = r * COLS;
    ctx.moveTo(px[start], basePy[start]);
    for (let c = 1; c < COLS; c++) ctx.lineTo(px[start + c], basePy[start + c]);
  }
  ctx.stroke();

  // Draw coupled spring mesh edges row by row (painter's order back to front).
  ctx.lineWidth = 1.15;
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const i = r * COLS + c;
      const energy = Math.min(1, Math.abs(u[i]) * 0.9);
      const isPos = u[i] >= 0;

      if (c < COLS - 1) {
        const j = i + 1;
        const avgE = Math.min(1, (Math.abs(u[i]) + Math.abs(u[j])) * 0.55);
        ctx.strokeStyle =
          avgE > 0.18
            ? isPos
              ? `rgba(36, 92, 230, ${0.18 + avgE * 0.62})`
              : `rgba(223, 77, 40, ${0.18 + avgE * 0.62})`
            : 'rgba(25, 36, 56, 0.17)';
        ctx.beginPath();
        ctx.moveTo(px[i], py[i]);
        ctx.lineTo(px[j], py[j]);
        ctx.stroke();
      }
      if (r < ROWS - 1) {
        const j = i + COLS;
        const avgE = Math.min(1, (Math.abs(u[i]) + Math.abs(u[j])) * 0.55);
        ctx.strokeStyle =
          avgE > 0.18
            ? isPos
              ? `rgba(36, 92, 230, ${0.16 + avgE * 0.58})`
              : `rgba(223, 77, 40, ${0.16 + avgE * 0.58})`
            : 'rgba(25, 36, 56, 0.14)';
        ctx.beginPath();
        ctx.moveTo(px[i], py[i]);
        ctx.lineTo(px[j], py[j]);
        ctx.stroke();
      }

      // Draw oscillator mass bead.
      const rad = (2.6 + energy * 3.8) * Math.max(0.75, liftScale);
      if (energy > 0.16) {
        ctx.fillStyle = isPos
          ? `rgba(36, 92, 230, ${0.55 + energy * 0.45})`
          : `rgba(223, 77, 40, ${0.55 + energy * 0.45})`;
      } else {
        ctx.fillStyle = 'rgba(22, 31, 48, 0.68)';
      }
      ctx.beginPath();
      ctx.arc(px[i], py[i], rad, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

new ResizeObserver(layout).observe(hero);
layout();
render(0);

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
