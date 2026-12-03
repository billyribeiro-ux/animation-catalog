/**
 * Split columns parallax: an image is sliced across vertical columns that travel at
 * independent parallax speeds on scroll, while each inner slice counter-shifts its crop.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SPEEDS = [-1.0, 0.55, -0.45, 0.95, -0.75, 0.4, -0.88]; // relative parallax velocity per column
const COLUMN_SHIFT = 58; // max vertical displacement (px) of the fastest column frame
const INNER_SHIFT = 52; // max counter-parallax shift (px) of the photograph inside each slice
const SCRUB = 0.85; // seconds the slices lag behind the scroll
// ---------------------------------------------------------------------------------------------

const grid = document.querySelector('[data-grid]');
const offsetReadout = document.querySelector('[data-offset]');

const columns = SPEEDS.map((speed) => {
  const col = document.createElement('div');
  col.className = 'col';
  const img = document.createElement('div');
  img.className = 'col-img';
  const tag = document.createElement('span');
  tag.className = 'col-tag';
  tag.textContent = `${speed > 0 ? '+' : ''}${speed.toFixed(2)}×`;
  col.append(img, tag);
  grid.appendChild(col);
  return { col, img, speed };
});

function layoutImages() {
  const gridRect = grid.getBoundingClientRect();
  const totalW = Math.max(1, gridRect.width);
  const imgH = Math.max(1, gridRect.height * 1.4);
  columns.forEach(({ col, img }) => {
    const left = col.offsetLeft;
    img.style.backgroundSize = `${totalW}px ${imgH}px`;
    img.style.backgroundPosition = `${-left}px center`;
  });
}

layoutImages();
new ResizeObserver(layoutImages).observe(grid);

columns.forEach(({ col, img }) => {
  gsap.set(col, { y: 0 });
  gsap.set(img, { y: 0 });
});

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      offsetReadout.textContent = `${String(Math.round(self.progress * 100)).padStart(2, '0')}%`;
    },
  },
});

columns.forEach(({ col, img, speed }) => {
  timeline.to(col, { y: speed * COLUMN_SHIFT }, 0);
  timeline.to(img, { y: -speed * INNER_SHIFT }, 0);
});
