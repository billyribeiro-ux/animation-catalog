/**
 * Scanline reveal. The photograph is on the page twice: a dimmed copy with a faint grid that
 * stands for the unscanned surface, and a full-colour copy clipped to the area the line has
 * already passed. The line itself is a glowing bar whose position is the same number.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.8; // seconds the line lags behind the scroll
const LEAD = 0.04; // share of the scroll held before the line starts
const TAIL = 0.06; // share of the scroll held after the line has finished
const LINES = 1080; // lines the readout counts across the frame
const FADE = 0.02; // share of the sweep over which the line fades out at the bottom edge
// ---------------------------------------------------------------------------------------------

const scan = document.querySelector('[data-scan]');
const lit = document.querySelector('[data-lit]');
const beam = document.querySelector('[data-beam]');
const lineEl = document.querySelector('[data-line]');
const exposureEl = document.querySelector('[data-exposure]');
const statusEl = document.querySelector('[data-status]');

const clamp01 = (value) => Math.min(1, Math.max(0, value));
const state = { p: 0 };

function render() {
  const s = clamp01((state.p - LEAD) / (1 - LEAD - TAIL)); // 0 at the top edge, 1 at the bottom

  lit.style.clipPath = `inset(0 0 ${((1 - s) * 100).toFixed(2)}% 0)`;
  beam.style.transform = `translate3d(0, ${(s * scan.clientHeight).toFixed(1)}px, 0)`;
  beam.style.opacity = s > 1 - FADE ? ((1 - s) / FADE).toFixed(3) : '1';

  lineEl.textContent = `${String(Math.round(s * LINES)).padStart(4, '0')} / ${LINES}`;
  exposureEl.textContent = `${Math.round(38 + s * 62)}%`;
  statusEl.textContent = s <= 0 ? 'Ready' : s < 1 ? 'Scanning' : 'Complete';
  statusEl.classList.toggle('on', s > 0 && s < 1);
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
