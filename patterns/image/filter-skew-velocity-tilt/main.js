/**
 * Velocity skew. Scroll deltas feed an impulse into a skewed value that decays exponentially,
 * and the plate column is sheared by skewY in proportion to it — fast hands bend the column,
 * a resting page stands square. The window's own scroll is the only driver, so programmatic
 * scrollTo works exactly like a wheel.
 */

// --- Tunables ---------------------------------------------------------------------------------
const IMPULSE = 0.012; // deg of skew per pixel scrolled
const MAX_SKEW = 7; // deg, the clamp either way
const DECAY = 0.55; // seconds for the skew to fall to 37% after a burst
// ---------------------------------------------------------------------------------------------

const stack = document.querySelector('[data-stack]');
const hud = document.querySelector('[data-hud]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let lastY = window.scrollY;
let vel = 0; // skewed impulse, in degrees
let last = performance.now();

function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  const y = window.scrollY;
  const delta = y - lastY;
  const rate = dt > 0 ? Math.abs(delta) / dt : 0;
  vel *= Math.exp(-dt / DECAY);
  vel += delta * IMPULSE;
  lastY = y;
  const skew = Math.max(-MAX_SKEW, Math.min(MAX_SKEW, vel));
  stack.style.transform = `skewY(${skew.toFixed(2)}deg)`;
  hud.textContent = `v ${Math.round(Math.min(9999, rate))} px/s · skew ${skew.toFixed(1)}°`;
  requestAnimationFrame(frame);
}

if (reduced) {
  hud.textContent = 'skew reduced';
} else {
  requestAnimationFrame(frame);
}
