/**
 * Column parallax grid: every column is translated from one end of its range to the other as
 * the grid travels through the viewport. Each column's `data-speed` sets how far it goes and in
 * which direction, so neighbours slide against each other, meet in the middle and part again.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1; // seconds the columns lag behind the scroll
const SHIFT = 150; // px a column at data-speed="1" travels from the centre of its range to either end, in a 720px-tall viewport
const START = 'top bottom'; // the grid starts moving when its top meets the bottom of the viewport
const END = 'bottom top'; // and stops when its bottom leaves the top of the viewport
// ---------------------------------------------------------------------------------------------

const unit = () => window.innerHeight / 720;
const columns = [...document.querySelectorAll('.col')];

// invalidateOnRefresh re-reads the function values after a resize, so the shift keeps its
// proportion of the viewport.
const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-grid]',
    start: START,
    end: END,
    scrub: SCRUB,
    invalidateOnRefresh: true,
  },
});

columns.forEach((column) => {
  const speed = Number(column.dataset.speed);
  timeline.fromTo(
    column,
    { y: () => -speed * SHIFT * unit() },
    { y: () => speed * SHIFT * unit(), ease: 'none', duration: 1 },
    0,
  );
});
