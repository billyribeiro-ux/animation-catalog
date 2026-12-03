/**
 * Five-layer parallax mountain ridges with scroll-driven moonrise.
 *
 * Each vector silhouette shifts vertically and slightly horizontally according to its calibrated
 * depth ratio while the moon ascends from behind the furthest massif and the sky transitions from
 * dusk rose to deep alpine night.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.75; // seconds the landscape lags behind scroll
const RIDGE_START_Y = [0, 3, 6, 9, 12]; // starting vertical offsets in vh (far to near)
const RIDGE_TRAVEL_Y = [-3, 3, 10, 18, 28]; // calibrated depth-ratio shifts in vh over scroll
const RIDGE_DRIFT_X = [-0.6, 0.9, -1.3, 1.8, -2.4]; // subtle lateral parallax drift in vw
const MOON_START_Y = 23; // starting moon vertical offset in vh (peeking behind ridge 1)
const MOON_END_Y = -23; // ending moon vertical offset in vh (high in the night sky)
const STAR_COUNT = 72; // deterministic star field points in the upper sky
// ---------------------------------------------------------------------------------------------

const SVG_NS = 'http://www.w3.org/2000/svg';
const starsSvg = document.querySelector('[data-stars]');
const moon = document.querySelector('[data-moon]');
const sky = document.querySelector('[data-sky]');
const mist = document.querySelector('[data-mist]');
const ridges = [...document.querySelectorAll('[data-ridge]')];
const heroCopy = document.querySelector('[data-hero-copy]');
const arrivalCopy = document.querySelector('[data-arrival]');
const altEl = document.querySelector('[data-alt]');
const elevEl = document.querySelector('[data-elev]');

// Populate a deterministic starfield so frames stay consistent across reloads.
let seed = 41;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
for (let i = 0; i < STAR_COUNT; i++) {
  const star = document.createElementNS(SVG_NS, 'circle');
  star.setAttribute('cx', (rand() * 1440).toFixed(1));
  star.setAttribute('cy', (rand() * 440).toFixed(1));
  star.setAttribute('r', (0.7 + rand() * 1.5).toFixed(2));
  star.setAttribute('fill', '#f9f2e4');
  star.setAttribute('opacity', (0.25 + rand() * 0.7).toFixed(2));
  starsSvg.appendChild(star);
}

// Establish clean starting positions outside the scrubbed timeline.
gsap.set(moon, { y: `${MOON_START_Y}vh`, x: '4vw', scale: 0.88 });
gsap.set(sky, { opacity: 0 });
gsap.set(starsSvg, { y: '0vh', opacity: 0.42 });
gsap.set(mist, { y: '0vh', opacity: 0.55 });
gsap.set(heroCopy, { y: 0, opacity: 1 });
gsap.set(arrivalCopy, { y: 24, opacity: 0 });
ridges.forEach((ridge, index) => {
  gsap.set(ridge, { y: `${RIDGE_START_Y[index]}vh`, x: '0vw' });
});

const tl = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const p = self.progress;
      const altitude = Math.round(2140 + p * 1700);
      const elevation = (4.2 + p * 38.6).toFixed(1);
      altEl.textContent = `${altitude.toLocaleString('en-US')} m`;
      elevEl.textContent = `+${elevation}°`;
    },
  },
});

tl.to(moon, { y: `${MOON_END_Y}vh`, x: '-4vw', scale: 1.06 }, 0)
  .to(sky, { opacity: 0.92 }, 0)
  .to(starsSvg, { y: '-4vh', opacity: 0.95 }, 0)
  .to(mist, { y: '10vh', opacity: 0.95 }, 0)
  .to(heroCopy, { y: -38, opacity: 0, duration: 0.42, ease: 'power1.in' }, 0.08)
  .to(arrivalCopy, { y: 0, opacity: 1, duration: 0.36, ease: 'power2.out' }, 0.6);

ridges.forEach((ridge, index) => {
  tl.to(
    ridge,
    {
      y: `${RIDGE_START_Y[index] + RIDGE_TRAVEL_Y[index]}vh`,
      x: `${RIDGE_DRIFT_X[index]}vw`,
    },
    0,
  );
});
