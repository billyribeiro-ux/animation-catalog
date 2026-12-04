/**
 * Velocity wave distortion. A field of horizontal rules is redrawn onto a fixed canvas
 * every frame the page has energy. A scroll-velocity estimate with a fast attack and a
 * slow release drives the bow amplitude, a directional lean and a stroke-brightness lift,
 * so the grid flexes while the page carries momentum and relaxes to a straight, calm grid
 * when the scrolling stops.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LINES = 22; // horizontal rules across the viewport
const SEGMENTS = 72; // polyline segments per rule
const V_MAX = 3200; // px/s of scroll speed that reads as full deflection
const ATTACK = 0.05; // seconds to pick up a scroll burst
const RELEASE = 0.9; // seconds for the burst to decay once scrolling stops
const AMP = 44; // px of bow at full momentum
const WAVELENGTH = 540; // px of the primary sine
const HARMONIC = 0.38; // strength of the second, shorter wave
const PHASE_STEP = 0.45; // phase offset from one rule to the next
const TILT = 26; // px of directional lean at full momentum
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const valueEl = document.querySelector('[data-value]');
const stateEl = document.querySelector('[data-state]');
const fillEl = document.querySelector('[data-fill]');

let width = 1;
let height = 1;
let dirty = true;

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  dirty = true;
}

let velocity = 0;
let lastY = window.scrollY;
let lastNow = performance.now();

function readVelocity(dt) {
  const y = window.scrollY;
  const inst = (y - lastY) / dt;
  lastY = y;
  const tau = Math.abs(inst) > Math.abs(velocity) ? ATTACK : RELEASE;
  velocity += (inst - velocity) * (1 - Math.exp(-dt / tau));
  return velocity;
}

function draw(strength, direction) {
  ctx.clearRect(0, 0, width, height);
  const padX = Math.round(width * 0.075);
  const top = Math.round(height * 0.16);
  const span = height * 0.68;
  ctx.lineWidth = 1;
  for (let i = 0; i < LINES; i++) {
    const env = Math.sin((Math.PI * (i + 0.5)) / LINES);
    const amp = AMP * strength * (0.3 + 0.7 * env);
    const baseY = top + (span * i) / (LINES - 1);
    ctx.beginPath();
    for (let j = 0; j <= SEGMENTS; j++) {
      const u = j / SEGMENTS;
      const x = padX + (width - 2 * padX) * u;
      const y =
        baseY +
        Math.sin((x / WAVELENGTH) * Math.PI * 2 + i * PHASE_STEP) * amp +
        Math.sin((x / (WAVELENGTH * 0.37)) * Math.PI * 2 + i * PHASE_STEP * 1.9 + 1.7) *
          amp *
          HARMONIC +
        direction * strength * TILT * Math.sin(Math.PI * u);
      if (j === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = `rgba(158, 206, 236, ${(0.15 + 0.55 * strength * env).toFixed(3)})`;
    ctx.stroke();
  }
}

let shownValue = null;
let shownState = '';

function frame(now) {
  const dt = Math.min(0.12, Math.max(0.002, (now - lastNow) / 1000));
  lastNow = now;
  const v = readVelocity(dt);
  const strength = Math.min(1, Math.abs(v) / V_MAX);
  if (strength > 0.004 || dirty) {
    draw(strength, v >= 0 ? 1 : -1);
    dirty = false;
  }

  const rounded = Math.round(v);
  if (rounded !== shownValue) {
    valueEl.textContent = `${rounded >= 0 ? '+' : '-'}${String(Math.abs(rounded)).padStart(4, '0')}`;
    shownValue = rounded;
  }
  const state = strength < 0.02 ? 'at rest' : strength > 0.55 ? 'surge' : 'settling';
  if (state !== shownState) {
    stateEl.textContent = state;
    shownState = state;
  }

  const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  fillEl.style.transform = `scaleX(${Math.min(1, window.scrollY / max).toFixed(4)})`;
  requestAnimationFrame(frame);
}

window.addEventListener('resize', resize);
resize();
draw(0, 1);
requestAnimationFrame(frame);
