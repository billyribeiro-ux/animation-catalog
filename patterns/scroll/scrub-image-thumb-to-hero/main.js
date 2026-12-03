/**
 * Thumbnail to hero. A pinned chapter keeps one full-viewport figure at its centre;
 * a scrubbed timeline grows it from a small rounded thumbnail to the full hero
 * while the intro copy leaves and an on-image caption arrives. The growth is a
 * transform scale, so the layout never reflows and the plate is pixel-exact at
 * full bleed.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const THUMB = 0.22; // figure scale at the start of the chapter
const RADIUS = 22; // px corner radius at thumbnail size, easing to 0 at full bleed
const SCRUB = 0.9; // seconds the growth lags behind the scroll
const INNER_SCALE = 1.16; // zoom the print settles from while the figure grows
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('[data-hero]');
const img = hero.querySelector('img');
const floor = document.querySelector('[data-floor]');
const cap = document.querySelector('[data-cap]');
const readout = document.querySelector('[data-readout]');

// Starting states live outside the scrubbed timeline so scroll 0 always shows them.
gsap.set(hero, { scale: THUMB, borderRadius: `${RADIUS}px` });
gsap.set(img, { scale: INNER_SCALE });

const timeline = gsap.timeline({
  defaults: { ease: 'none', duration: 1 },
  scrollTrigger: {
    trigger: '.track',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const scale = THUMB + (1 - THUMB) * self.progress;
      readout.textContent = String(Math.round(scale * 100)).padStart(3, '0');
    },
  },
});

timeline
  .to(hero, { scale: 1, borderRadius: '0px', duration: 0.85, ease: 'power2.inOut' }, 0)
  .to(img, { scale: 1, duration: 1, ease: 'power1.out' }, 0)
  .to('.side', { autoAlpha: 0, y: -34, duration: 0.2, ease: 'power2.in' }, 0.2)
  .to(floor, { opacity: 1, duration: 0.18 }, 0.68)
  .to(cap, { autoAlpha: 1, y: 0, duration: 0.14, ease: 'power2.out' }, 0.86);
