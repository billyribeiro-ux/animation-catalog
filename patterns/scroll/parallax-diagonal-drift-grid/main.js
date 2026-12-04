/**
 * Diagonal drift grid: four fixed columns of posters, each translated on its own
 * diagonal vector (x in vw, y in px) by a scroll-scrubbed timeline. Different
 * column speeds give the grid its parallax depth while vertical scroll advances.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.2; // seconds the grid lags behind the scroll
const SPEEDS = [1, 0.72, 0.9, 0.58]; // one travel multiplier per column
const DRIFT_VW = [-7, 6, -5, 8]; // horizontal drift per column, in vw
const PER_COL = 5; // posters stacked in each column
const TITLES = [
  'Meridian I', 'Dune Study', 'Gate 9', 'Loop Field', 'Half Light',
  'Ash Grid', 'Tide Arc', 'Room 12', 'Static Bloom', 'North Fold',
  'Ember Row', 'Quiet Machines', 'Salt Air', 'Vantage', 'Low Sun',
  'Paper Sky', 'Iron Garden', 'Slow Signal', 'Winter Kit', 'Exit Music',
];
// ---------------------------------------------------------------------------------------------

const cols = [...document.querySelectorAll('[data-col]')];
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

cols.forEach((col, ci) => {
  for (let i = 0; i < PER_COL; i++) {
    const n = ci * PER_COL + i;
    const img = String((n % 8) + 1).padStart(2, '0');
    col.insertAdjacentHTML(
      'beforeend',
      `<figure class="poster">
        <img src="/assets/abstract-${img}.jpg" alt="" loading="eager" />
        <figcaption><b>${TITLES[n]}</b><span>${2019 + (n % 6)}</span></figcaption>
      </figure>`,
    );
  }
});

const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      readout.textContent = String(Math.round(self.progress * 100)).padStart(3, '0');
      gsap.set(fill, { scaleX: self.progress });
    },
  },
});

cols.forEach((col, i) => {
  // Travel exactly as far as the column is taller than the viewport (times its speed),
  // so the visible window always stays inside the stack.
  const travel = Math.max(1, col.scrollHeight - window.innerHeight);
  timeline.to(col, { y: -travel * SPEEDS[i], x: `${DRIFT_VW[i]}vw`, ease: 'none', duration: 1 }, 0);
});

window.addEventListener('resize', () => {
  ScrollTrigger.refresh();
});
