/**
 * Timeline year ticks. A pinned ruler of years slides sideways so the ticks run past a fixed
 * needle while the reader scrolls. The strip is one scrubbed linear translate; the big year
 * readout snaps to whichever tick sits on the needle (rounding in the scrub math, no scroll
 * snap), the matching tick lights up, and an era note swaps alongside.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const START_YEAR = 1998;
const END_YEAR = 2026;
const TICK = 96; // px per tick; keep in sync with the .tickcol width in the CSS
const SCRUB = 1; // seconds the ruler lags behind the scroll
// ---------------------------------------------------------------------------------------------

const strip = document.querySelector('[data-strip]');
const yearEl = document.querySelector('[data-year]');
const eraEl = document.querySelector('[data-era]');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

const ERAS = [
  { until: 2004, text: 'Founding years — the studio prints its first field catalogue.' },
  { until: 2012, text: 'Expansion — three more presses, a second city, a night shift.' },
  { until: 2019, text: 'The digital turn — the archive moves online, paper stays.' },
  { until: Infinity, text: 'Present day — the record continues, one year per tick.' },
];

const years = [];
for (let year = START_YEAR; year <= END_YEAR; year++) years.push(year);

const columns = years.map((year) => {
  const column = document.createElement('div');
  column.className = year % 5 === 0 ? 'tickcol major' : 'tickcol';
  column.innerHTML = '<span class="stem"></span><span class="yr"></span>';
  column.querySelector('.yr').textContent = String(year);
  strip.appendChild(column);
  return column;
});

columns[0].classList.add('active');

let active = 0; // tick currently snapped under the needle, so the DOM is only touched on change

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      readout.textContent = String(Math.round(self.progress * 100)).padStart(3, '0');
      gsap.set(fill, { scaleX: self.progress });
      const index = Math.max(0, Math.min(years.length - 1, Math.round((years.length - 1) * self.progress)));
      if (index !== active) {
        active = index;
        yearEl.textContent = String(years[index]);
        eraEl.textContent = ERAS.find((era) => years[index] < era.until).text;
        columns.forEach((column, position) => column.classList.toggle('active', position === index));
      }
    },
  },
});

timeline.fromTo(strip, { x: 0 }, { x: -(years.length - 1) * TICK }, 0);
