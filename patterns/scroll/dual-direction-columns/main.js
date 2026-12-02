/**
 * Three-column alternating-direction parallax gallery driven by vertical scroll.
 *
 * Columns I and III travel upward at different parallax multipliers while Column II starts
 * anchored near the bottom of its track and travels downward, keeping every column filled
 * edge-to-edge without gaps across the entire scroll range.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.75; // seconds the column motion lags behind scroll
const COL_CONFIG = [
  { dir: -1, share: 0.68 }, // Column I: moves up at base parallax ratio
  { dir: 1, share: 0.86 }, // Column II: moves down in opposite direction
  { dir: -1, share: 0.98 }, // Column III: moves up faster than Column I
];
// ---------------------------------------------------------------------------------------------

const viewport = document.querySelector('[data-viewport]');
const cols = [...document.querySelectorAll('[data-col]')];
const readouts = [...document.querySelectorAll('[data-val]')];

const state = { progress: 0 };

function render() {
  const p = Math.max(0, Math.min(1, state.progress));
  const vh = viewport.clientHeight || window.innerHeight;

  cols.forEach((col, index) => {
    const { dir, share } = COL_CONFIG[index];
    const overflow = Math.max(260, col.scrollHeight - vh);
    const travel = overflow * share;

    // Upward columns begin at y = 0 and move to -travel; downward columns begin at -travel and move to 0.
    const y = dir < 0 ? -p * travel : -(1 - p) * travel;
    col.style.transform = `translate3d(0, ${y.toFixed(1)}px, 0)`;

    const delta = Math.round(dir < 0 ? -p * travel : p * travel);
    const sign = delta > 0 ? '+' : '';
    readouts[index].textContent = `${sign}${delta}px`;
  });
}

render();

const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

timeline.to(
  state,
  {
    progress: 1,
    duration: 1,
    ease: 'none',
    onUpdate: render,
  },
  0,
);

window.addEventListener('resize', render);
