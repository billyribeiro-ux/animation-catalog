/**
 * Framed gallery wall pan.
 *
 * A virtual camera glides horizontally along a lit dark museum wall from one matted,
 * framed photograph to the next while overhead spotlights parallax slightly behind the wall
 * plane, giving true architectural depth.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.1; // seconds the gallery camera lags behind scroll
const LIGHT_PARALLAX = 0.86; // ratio of overhead track-light travel to wall travel
const TITLES = [
  '01 — Amber Meridian',
  '02 — Silent Ridge',
  '03 — Orbital Study IV',
];
// ---------------------------------------------------------------------------------------------

const wall = document.querySelector('[data-wall]');
const lights = document.querySelector('[data-lights]');
const exhibits = [...document.querySelectorAll('.exhibit')];
const captionEl = document.querySelector('[data-caption]');
const indexEl = document.querySelector('[data-index]');
const fillEl = document.querySelector('[data-fill]');

function getPanDistance() {
  if (exhibits.length < 2) return 0;
  const first = exhibits[0];
  const last = exhibits[exhibits.length - 1];
  return (last.offsetLeft + last.offsetWidth * 0.5) - (first.offsetLeft + first.offsetWidth * 0.5);
}

gsap.set([wall, lights], { x: 0 });

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    invalidateOnRefresh: true,
    onUpdate(self) {
      const p = self.progress;
      const active = Math.min(TITLES.length - 1, Math.round(p * (TITLES.length - 1)));
      captionEl.textContent = TITLES[active];
      indexEl.textContent = `${String(active + 1).padStart(2, '0')} / ${String(TITLES.length).padStart(2, '0')}`;
      gsap.set(fillEl, { scaleX: p });
    },
  },
});

timeline
  .to(wall, { x: () => -getPanDistance() }, 0)
  .to(lights, { x: () => -getPanDistance() * LIGHT_PARALLAX }, 0);
