/**
 * Velocity scale. A rAF loop turns window scroll into a smoothed, signed velocity; each
 * lineup name scales, stretches, skews and drifts by its own share of that velocity, so
 * fast scrolling makes the bill breathe and everything settles when the scroll stops.
 */

// --- Tunables ---------------------------------------------------------------------------------
const MAX_SPEED = 2400; // px/s of scroll that counts as full velocity
const ATTACK = 0.07; // seconds to reach a new peak
const RELEASE = 1.6; // seconds to settle back after the scroll stops
const MAX_SKEW = 3.2; // degrees of skew at full velocity
const MAX_DRIFT = 30; // px of sideways drift at full velocity
// ---------------------------------------------------------------------------------------------

const names = [...document.querySelectorAll('[data-row] h2')];
const meterOut = document.querySelector('[data-meter]');
const meterBar = document.querySelector('[data-bar]');

// Per-row personality: alternating direction, varied amounts of scale and stretch.
const PROFILE = names.map((_, i) => ({
  scale: 0.13 + ((i * 29) % 5) * 0.034,
  stretch: 0.2 + ((i * 17) % 4) * 0.09,
  dir: i % 2 === 0 ? 1 : -1,
}));

let lastY = window.scrollY;
let lastT = 0;
let velocity = 0;

const frame = (nowMs) => {
  const now = nowMs / 1000;
  const dt = Math.min(0.1, lastT ? Math.max(0.001, now - lastT) : 0.016);
  lastT = now;
  const y = window.scrollY;
  const raw = (y - lastY) / dt;
  lastY = y;
  const target = Math.max(-1, Math.min(1, raw / MAX_SPEED));
  const tau = Math.abs(target) > Math.abs(velocity) ? ATTACK : RELEASE;
  velocity += (target - velocity) * (1 - Math.exp(-dt / tau));
  if (Math.abs(velocity) < 0.003) velocity = 0;

  const energy = Math.abs(velocity);
  names.forEach((name, i) => {
    const p = PROFILE[i];
    const sx = 1 + energy * p.scale * p.dir;
    const sy = 1 + energy * p.stretch * p.dir;
    const skew = velocity * MAX_SKEW * p.dir * 0.75;
    const drift = velocity * MAX_DRIFT * p.dir;
    name.style.transform = `translateX(${drift.toFixed(1)}px) scale(${sx.toFixed(3)}, ${sy.toFixed(3)}) skewY(${skew.toFixed(2)}deg)`;
  });

  meterOut.textContent = `${String(Math.round(energy * 100)).padStart(3, '0')}%`;
  meterBar.style.transform = `scaleX(${energy.toFixed(3)})`;
  requestAnimationFrame(frame);
};
requestAnimationFrame(frame);
