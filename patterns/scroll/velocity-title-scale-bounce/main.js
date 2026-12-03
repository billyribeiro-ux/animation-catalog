/**
 * Velocity title scale. A scroll listener turns the window's instantaneous scroll velocity
 * into a small extra scale on every display title: the faster the page moves, the more the
 * titles swell. The swell eases down gradually while you keep moving, then an elastic tween
 * snaps it back to exactly 1 with a visible bounce once the burst has passed. The titles
 * scale from their left edge so the effect reads as emphasis, not wobble.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const MAX_POP = 0.16;      // extra scale at or above the reference velocity
const VELOCITY_DIV = 1400; // px/s of scroll that maps to the full swell
const HOLD = 1.1;          // seconds the swell eases down before the bounce
const SETTLE = 1.1;        // seconds of elastic bounce back to rest
// ---------------------------------------------------------------------------------------------

const titles = document.querySelectorAll('[data-title]');
const chip = document.querySelector('[data-scale]');
gsap.set(titles, { transformOrigin: '0% 70%' });
const setter = gsap.quickSetter(titles, 'scale');
const apply = () => {
  setter(1 + proxy.pop);
  chip.textContent = `×${(1 + proxy.pop).toFixed(2)}`;
};
const proxy = { pop: 0 };
let bounce = null;

let lastY = window.scrollY;
let lastT = performance.now();

window.addEventListener(
  'scroll',
  () => {
    const now = performance.now();
    const velocity = Math.abs(((window.scrollY - lastY) / Math.max(now - lastT, 1)) * 1000);
    lastY = window.scrollY;
    lastT = now;
    const pop = Math.min(MAX_POP, (velocity / VELOCITY_DIV) * MAX_POP);
    if (pop > proxy.pop) {
      proxy.pop = pop;
      if (bounce) bounce.kill();
      bounce = gsap
        .timeline()
        .to(proxy, { pop: pop * 0.6, duration: HOLD, ease: 'power2.out', onUpdate: apply })
        .to(proxy, { pop: 0, duration: SETTLE, ease: 'elastic.out(1, 0.5)', onUpdate: apply });
    }
  },
  { passive: true }
);
