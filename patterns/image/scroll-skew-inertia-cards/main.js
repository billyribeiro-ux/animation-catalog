/**
 * Velocity skew feed. The page scrolls natively; a rAF loop keeps a smoothed copy of the
 * scroll position, and the velocity of that proxy shears every photograph card with skewY,
 * plus a small alternating per-card lag so the stack separates like a deck being pushed.
 * The skew exists only while the scroll is settling, which is what gives the inertia feel.
 * The same proxy drives the positions, so the bend always points against the travel.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SMOOTH = 0.17; // seconds; time constant of the smoothed scroll proxy — higher, longer tails
const MAX_SKEW = 5.5; // degrees of shear at full speed
const SKEW_GAIN = 0.011; // degrees per pixel-per-second of proxy velocity
const LAGS = [0.004, 0.009]; // seconds of follow-up lag, alternating per card
// ---------------------------------------------------------------------------------------------

const cards = [...document.querySelectorAll('[data-card]')];
const hud = document.querySelector('[data-velocity]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let target = window.scrollY;
let current = target;
let last = performance.now();

window.addEventListener('scroll', () => {
  target = window.scrollY;
}, { passive: true });

if (!reduced) {
  const frame = (now) => {
    const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
    last = now;
    const previous = current;
    current += (target - current) * (1 - Math.exp(-dt / SMOOTH));
    const velocity = (current - previous) / dt; // px per second, already smoothed by the proxy
    const skew = Math.max(-MAX_SKEW, Math.min(MAX_SKEW, velocity * SKEW_GAIN));
    for (let index = 0; index < cards.length; index++) {
      const lag = LAGS[index % LAGS.length];
      cards[index].style.transform = `translateY(${(-velocity * lag).toFixed(2)}px) skewY(${skew.toFixed(3)}deg)`;
    }
    if (hud) {
      hud.textContent = `${String(Math.min(9999, Math.round(Math.abs(velocity)))).padStart(4, '0')} px/s`;
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
