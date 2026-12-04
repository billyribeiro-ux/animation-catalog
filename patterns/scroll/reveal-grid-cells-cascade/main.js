/**
 * Diagonal grid cascade. Each cell in a multi-column grid is unwrapped from a top-down clip
 * while its image settles from a slight zoom. The start delay of every cell is
 * (row + column) * step, so a crisp wavefront travels corner to corner across the grid when
 * the section scrolls into the viewport.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const DIAGONAL = 0.16;       // seconds between diagonal wavefronts (one row or column step)
const DURATION = 0.9;        // seconds a cell takes to unclip
const IMAGE_DURATION = 1.15; // seconds the inner image takes to settle from its zoom
const CAPTION_AT = 0.22;     // seconds after its cell a caption starts arriving
const START = 'top 78%';     // when the grid begins revealing
// -----------------------------------------------------------------------------------------------

const grid = document.querySelector('[data-grid]');
const cells = [...grid.querySelectorAll('.cell')];
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const prime = (cell) => {
  gsap.set(cell.querySelector('.frame'), { clipPath: 'inset(0% 0% 100% 0%)' });
  gsap.set(cell.querySelector('img'), { scale: 1.14, yPercent: -4 });
  gsap.set(cell.querySelector('figcaption'), { opacity: 0, y: 16 });
};

const show = (cell) => {
  gsap.set(cell.querySelector('.frame'), { clipPath: 'inset(0% 0% 0% 0%)' });
  gsap.set(cell.querySelector('img'), { scale: 1, yPercent: 0 });
  gsap.set(cell.querySelector('figcaption'), { opacity: 1, y: 0 });
};

if (reduced) {
  cells.forEach(show);
} else {
  cells.forEach(prime);

  const timeline = gsap.timeline({ scrollTrigger: { trigger: grid, start: START, once: true } });

  cells.forEach((cell, index) => {
    const row = Math.floor(index / 3);
    const col = index % 3;
    const at = (row + col) * DIAGONAL;
    timeline
      .to(cell.querySelector('.frame'), { clipPath: 'inset(0% 0% 0% 0%)', duration: DURATION, ease: 'power3.inOut' }, at)
      .to(cell.querySelector('img'), { scale: 1, yPercent: 0, duration: IMAGE_DURATION, ease: 'power3.out' }, at)
      .to(cell.querySelector('figcaption'), { opacity: 1, y: 0, duration: 0.55, ease: 'power2.out' }, at + CAPTION_AT);
  });
}
