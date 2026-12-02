/**
 * Quarter turn. A framed print starts rotated a quarter turn and eases to upright as the page
 * scrolls through a pinned stage. A dial needle shares the same angle and the readouts are
 * derived from it, so everything on screen agrees on how far the turn has come.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.8; // seconds the print lags behind the scroll
const TURN = -90; // degrees to rotate; negative turns the print counter-clockwise
const HOLD = 0.08; // share of the scroll held at each end before the turn starts and after it ends
// ---------------------------------------------------------------------------------------------

const spinning = [...document.querySelectorAll('[data-spin]')];
const angleEl = document.querySelector('[data-angle]');
const statusEl = document.querySelector('[data-status]');

const clamp01 = (value) => Math.min(1, Math.max(0, value));
const state = { p: 0 };

const angleOf = (p) => TURN * (1 - clamp01((p - HOLD) / (1 - HOLD * 2)));

function render() {
  const angle = angleOf(state.p);
  const transform = `rotate(${angle}deg)`;
  for (const element of spinning) element.style.transform = transform;
  angleEl.textContent = angle < -0.5 ? `−${Math.round(-angle)}°` : '0°';
  statusEl.textContent = angle <= TURN * 0.66 ? 'Sideways' : angle <= TURN * 0.12 ? 'Turning' : 'Upright';
}

render();

if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  state.p = 1;
  render();
} else {
  gsap
    .timeline({
      defaults: { duration: 1, ease: 'none' },
      scrollTrigger: { trigger: '[data-track]', start: 'top top', end: 'bottom bottom', scrub: SCRUB },
    })
    .to(state, { p: 1, onUpdate: render }, 0);
}
