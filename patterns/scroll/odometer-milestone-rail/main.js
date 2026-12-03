/**
 * Odometer milestone rail: a sticky left panel drives four rolling vertical digit drums
 * through five numeric milestones as the editorial chapters scroll past on the right.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.7; // seconds the digit reels lag behind scroll
const CELL_HEIGHT = 76; // pixel height of one digit cell inside each drum
const MILESTONES = [
  { value: 24, year: '1978', label: 'First Alpine Hydro Station' },
  { value: 168, year: '1994', label: 'Coastal Wind Corridor' },
  { value: 740, year: '2008', label: 'Offshore North Array' },
  { value: 2190, year: '2018', label: 'Pumped Thermal Reserve' },
  { value: 4850, year: '2026', label: 'Continental DC Intertie' },
];
// ---------------------------------------------------------------------------------------------

const drumsEl = document.querySelector('[data-drums]');
const yearEl = document.querySelector('[data-year]');
const phaseEl = document.querySelector('[data-phase]');
const captionEl = document.querySelector('[data-caption]');
const stepItems = [...document.querySelectorAll('[data-steps] li')];

const DIGITS = 4;
const strips = [];

for (let d = 0; d < DIGITS; d++) {
  const win = document.createElement('div');
  win.className = 'drum-window';
  const strip = document.createElement('div');
  strip.className = 'drum-strip';
  // Digits 0..9 plus duplicate 0 at index 10 so wraparound at 9 -> 0 is seamless.
  for (let n = 0; n <= 10; n++) {
    const cell = document.createElement('div');
    cell.className = 'drum-cell';
    cell.textContent = String(n % 10);
    strip.appendChild(cell);
  }
  win.appendChild(strip);
  drumsEl.appendChild(win);
  strips.push(strip);
}

// Mechanical odometer carry: higher drums stay centered on their digit until the lower
// place values enter the final 1-unit rollover window before carrying to the next numeral.
const placeDivisors = [1000, 100, 10, 1];
const drumPosition = (value, place) => {
  const safe = Math.max(0, value);
  if (place === 1) return safe % 10;
  const digit = Math.floor(safe / place) % 10;
  const rem = safe % place;
  const carry = rem > place - 1 ? rem - (place - 1) : 0;
  return (digit + carry) % 10;
};

const renderValue = (numericValue) => {
  placeDivisors.forEach((place, index) => {
    const pos = drumPosition(numericValue, place);
    gsap.set(strips[index], { y: -pos * CELL_HEIGHT });
  });
};

// Smooth step interpolation between adjacent milestones.
const valueAtProgress = (progress) => {
  const maxIdx = MILESTONES.length - 1;
  const scaled = gsap.utils.clamp(0, maxIdx, progress * maxIdx);
  const idx = Math.min(maxIdx - 1, Math.floor(scaled));
  const local = scaled - idx;
  const eased = local * local * (3 - 2 * local);
  return MILESTONES[idx].value + (MILESTONES[idx + 1].value - MILESTONES[idx].value) * eased;
};

const updateUI = (p) => {
  renderValue(valueAtProgress(p));
  const active = Math.min(MILESTONES.length - 1, Math.round(p * (MILESTONES.length - 1)));
  const current = MILESTONES[active];
  yearEl.textContent = current.year;
  phaseEl.textContent = `PHASE 0${active + 1} / 0${MILESTONES.length}`;
  captionEl.textContent = current.label;
  stepItems.forEach((li, i) => li.classList.toggle('active', i === active));
};

const state = { progress: 0 };
updateUI(0);

gsap.to(state, {
  progress: 1,
  ease: 'none',
  onUpdate() {
    updateUI(state.progress);
  },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});
