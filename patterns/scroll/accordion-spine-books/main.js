/**
 * Accordion spine books: a row of five vertical linen-bound book spines on a shelf smoothly
 * rotates and expands open one volume at a time on vertical scroll to reveal each cover and synopsis.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.7; // seconds the shelf opening lags behind scroll
const CLOSED_WIDTH = 78; // px width of a closed spine
const OPEN_WIDTH = 560; // px width of the fully opened volume
const CLOSED_ROTATE_Y = -72; // degrees the cover swings closed around the spine hinge
const TITLES = [
  'VOL I — Thermal Stone',
  'VOL II — Tidal Cartography',
  'VOL III — Botanical Grids',
  'VOL IV — Brass & Pendulum',
  'VOL V — Nocturne Type',
];
// ---------------------------------------------------------------------------------------------

const books = [...document.querySelectorAll('[data-book]')];
const covers = books.map((b) => b.querySelector('[data-cover]'));
const volReadout = document.querySelector('[data-vol-readout]');
const activeTitleEl = document.querySelector('[data-active-title]');
const railFill = document.querySelector('[data-rail-fill]');

const smooth = (t) => t * t * (3 - 2 * t);

function render(progress) {
  const count = books.length;
  const cursor = progress * (count - 1);
  const nearest = Math.round(cursor);

  books.forEach((book, idx) => {
    const dist = Math.abs(cursor - idx);
    const openness = smooth(Math.max(0, 1 - dist));
    const width = CLOSED_WIDTH + (OPEN_WIDTH - CLOSED_WIDTH) * openness;
    const rotY = CLOSED_ROTATE_Y * (1 - openness);

    book.style.flex = `0 0 ${width.toFixed(1)}px`;
    book.style.zIndex = String(Math.round(10 + openness * 20));
    gsap.set(covers[idx], {
      rotateY: rotY,
      opacity: 0.18 + openness * 0.82,
    });
  });

  volReadout.textContent = `${String(nearest + 1).padStart(2, '0')} / ${String(count).padStart(2, '0')}`;
  activeTitleEl.textContent = TITLES[nearest];
  gsap.set(railFill, { scaleX: progress });
}

render(0);

const proxy = { progress: 0 };
gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
}).to(proxy, {
  progress: 1,
  duration: 1,
  ease: 'none',
  onUpdate() {
    render(proxy.progress);
  },
}, 0);
