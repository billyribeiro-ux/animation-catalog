/**
 * Waffle grid fill. A hundred-unit grid is claimed category by category as the scroll steps
 * through the legend: each unit pops from a faint placeholder into its category colour, the
 * legend row for the active category brightens, and a counter tallies the units claimed so
 * far. One scrubbed timeline holds the whole sequence, all windows laid out on a 0–1 span.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.8; // seconds the grid lags behind the scroll
const WINDOW = 0.17; // timeline seconds each category takes to claim its units
const FIRST_AT = 0.02; // timeline second the first category starts
const POP_DURATION = 0.045; // timeline seconds for one unit to pop in
// ---------------------------------------------------------------------------------------------

const CATEGORIES = [
  { name: 'Grid electricity', units: 46, color: '#2f8f7a' },
  { name: 'Rooftop solar', units: 24, color: '#e3a93c' },
  { name: 'Wind plan', units: 17, color: '#4f7dd9' },
  { name: 'Gas backup', units: 8, color: '#c65b4e' },
  { name: 'Community hydro', units: 5, color: '#7b5ea7' },
];

const grid = document.querySelector('[data-grid]');
const legendRows = [...document.querySelectorAll('[data-legend] li')];
const countEl = document.querySelector('[data-count]');

// Build the 10x10 grid of placeholder units.
const cells = [];
for (let i = 0; i < 100; i++) {
  const cell = document.createElement('div');
  cell.className = 'cell';
  grid.appendChild(cell);
  cells.push(cell);
}

// The counter reads off a plain proxy so each category window can tween it.
const counter = { filled: 0 };
const writeCount = () => {
  countEl.textContent = String(Math.round(counter.filled));
};

const timeline = gsap.timeline({
  defaults: { ease: 'none' },
  scrollTrigger: {
    trigger: '.track',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

let claimed = 0;
CATEGORIES.forEach((category, index) => {
  const start = FIRST_AT + index * (WINDOW + 0.02);
  const group = cells.slice(claimed, claimed + category.units);
  const stagger = index < CATEGORIES.length - 1 ? (WINDOW - POP_DURATION) / (category.units - 1) : 0.02;

  timeline.to(
    group,
    { scale: 1, backgroundColor: category.color, duration: POP_DURATION, stagger, ease: 'back.out(2.2)' },
    start
  );
  timeline.to(legendRows[index], { opacity: 1, duration: 0.03 }, start);
  timeline.to(legendRows[index], { opacity: 0.78, duration: 0.03 }, start + WINDOW - 0.04);
  timeline.to(counter, { filled: claimed + category.units, duration: WINDOW, ease: 'power1.out', onUpdate: writeCount }, start);

  claimed += category.units;
});
writeCount();
