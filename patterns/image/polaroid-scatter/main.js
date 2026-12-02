/**
 * Polaroid scatter. Eight prints hang in a neat grid on a pinned desk. Scroll runs them home
 * from a scattered, tilted pile, one after another: position, rotation and scale all ease back
 * to rest, so the pile straightens into the grid as the reader moves through.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const PIN = 1.8; // viewports of scroll the desk stays pinned for
const SCRUB = 1; // seconds the prints lag behind the scroll
const SETTLE = 0.8; // timeline time each print takes to land
const STAGGER = 0.028; // timeline time between one print and the next
const ORDER = [3, 0, 5, 1, 6, 2, 7, 4]; // the order the prints land in, by DOM position
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('[data-hero]');
const prints = gsap.utils.toArray('.print');
const tidy = document.querySelector('[data-tidy]');
const bar = document.querySelector('[data-bar]');

if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const sort = gsap.timeline({
    scrollTrigger: {
      trigger: hero,
      start: 'top top',
      end: () => `+=${window.innerHeight * PIN}`,
      pin: true,
      scrub: SCRUB,
      invalidateOnRefresh: true,
      onUpdate: (self) => {
        tidy.textContent = String(Math.round(self.progress * 100)).padStart(3, '0');
        bar.style.transform = `scaleX(${self.progress})`;
      },
    },
  });
  // data-x and data-y are vw and vh; data-r and data-s are the scattered rotation and scale.
  prints.forEach((print, at) => {
    const { x, y, r, s } = print.dataset;
    sort.fromTo(
      print,
      { x: () => (hero.clientWidth * x) / 100, y: () => (hero.clientHeight * y) / 100, rotation: +r, scale: +s },
      { x: 0, y: 0, rotation: 0, scale: 1, duration: SETTLE, ease: 'power2.inOut' },
      ORDER.indexOf(at) * STAGGER,
    );
  });
  tidy.textContent = '000';
}
