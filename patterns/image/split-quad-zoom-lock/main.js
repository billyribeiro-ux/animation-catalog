/**
 * Split quad zoom lock: four oversized quadrant crops converge inward on scroll and zoom
 * down from magnified crops to lock seamlessly into one continuous photographic plate.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const START_SCALE = 1.36; // oversized image zoom inside each quadrant before lock
const START_SPREAD = 26; // outward pixel separation of each quadrant at scroll 0
const SCRUB = 0.85; // seconds the registration lags smoothly behind scroll
// ---------------------------------------------------------------------------------------------

const quads = [...document.querySelectorAll('.quad')];
const imgs = quads.map((q) => q.querySelector('img'));
const tags = quads.map((q) => q.querySelector('.quad-tag'));
const crosshair = document.querySelector('[data-crosshair]');
const scaleEl = document.querySelector('[data-scale]');
const lockEl = document.querySelector('[data-lock]');
const stateEl = document.querySelector('[data-state]');

const directions = [
  [-1, -1],
  [1, -1],
  [-1, 1],
  [1, 1],
];

// Establish starting cropped & separated geometry before creating the scrubbed timeline.
quads.forEach((quad, i) => {
  const [dx, dy] = directions[i];
  gsap.set(quad, { x: dx * START_SPREAD, y: dy * START_SPREAD });
  gsap.set(imgs[i], { scale: START_SCALE, xPercent: dx * -4, yPercent: dy * -4 });
});
gsap.set(crosshair, { opacity: 0.9, scale: 1.07 });

const timeline = gsap.timeline({
  defaults: { duration: 1 },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const p = self.progress;
      const eased = 1 - (1 - p) ** 3;
      const curScale = START_SCALE + (1 - START_SCALE) * eased;
      scaleEl.textContent = `${curScale.toFixed(2)}×`;
      lockEl.textContent = `${String(Math.round(p * 100)).padStart(2, '0')}%`;
      stateEl.textContent = p > 0.94 ? 'PLATE LOCKED · 1:1' : p > 0.15 ? 'CONVERGING QUADRANTS' : 'SEPARATED CROPS';
    },
  },
});

quads.forEach((quad, i) => {
  timeline.to(quad, { x: 0, y: 0, boxShadow: '0 0 0 0 rgba(22,21,19,0)', duration: 0.94, ease: 'power3.inOut' }, 0);
  timeline.to(imgs[i], { scale: 1, xPercent: 0, yPercent: 0, duration: 0.96, ease: 'power3.inOut' }, 0);
});

timeline.to(tags, { opacity: 0, y: 6, duration: 0.32, ease: 'power2.in' }, 0.64);
timeline.to(crosshair, { scale: 1, opacity: 0.25, duration: 0.95, ease: 'power3.inOut' }, 0);
