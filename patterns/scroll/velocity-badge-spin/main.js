/**
 * Velocity badge spin. A circular stamp with type set on a ring idles at a slow drift.
 * Its target angular pace is the idle drift plus a share of the page's scroll velocity,
 * and the current pace chases that target through its own spring, so the badge whips
 * around in the direction of travel while the page has momentum, coasts, and settles
 * back to its idle turn.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BASE_SPIN = 9; // deg/s of idle drift
const VELOCITY_COEF = 0.09; // extra deg/s per px/s of scroll velocity
const SPIN_TAU = 0.45; // seconds the pace takes to reach its target
const PULSE = 0.07; // extra scale at full momentum
const V_MAX = 3400; // px/s that reads as full momentum
const ATTACK = 0.05; // seconds to pick up a scroll burst
const RELEASE = 0.85; // seconds for the burst reading to decay
// ---------------------------------------------------------------------------------------------

const rotor = document.querySelector('[data-rotor]');
const valueEl = document.querySelector('[data-value]');

let velocity = 0;
let lastY = window.scrollY;
let lastNow = performance.now();
let spinVel = 0;
let angle = 0;
let shownValue = null;

function frame(now) {
  const dt = Math.min(0.12, Math.max(0.002, (now - lastNow) / 1000));
  lastNow = now;
  const y = window.scrollY;
  const inst = (y - lastY) / dt;
  lastY = y;
  const tau = Math.abs(inst) > Math.abs(velocity) ? ATTACK : RELEASE;
  velocity += (inst - velocity) * (1 - Math.exp(-dt / tau));

  const targetSpin = BASE_SPIN + velocity * VELOCITY_COEF;
  spinVel += (targetSpin - spinVel) * (1 - Math.exp(-dt / SPIN_TAU));
  angle = (angle + spinVel * dt) % 360;

  const strength = Math.min(1, Math.abs(velocity) / V_MAX);
  const scale = 1 + strength * PULSE;
  rotor.style.transform = `rotate(${angle.toFixed(2)}deg) scale(${scale.toFixed(3)})`;

  const rounded = Math.round(velocity);
  if (rounded !== shownValue) {
    valueEl.textContent = `${rounded >= 0 ? '+' : '-'}${String(Math.abs(rounded)).padStart(4, '0')}`;
    shownValue = rounded;
  }
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
