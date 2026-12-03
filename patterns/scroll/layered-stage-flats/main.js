/**
 * Layered stage flats: theatrical foreground, midground, and backdrop flats slide laterally
 * apart on scroll at staggered speeds to expose a lit central vignette.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.75; // seconds the stage flats trail scroll
const FORE_TRAVEL = 104; // % lateral slide for foreground proscenium wings
const MID_TRAVEL = 92; // % lateral slide for midground wings
const BACK_TRAVEL = 82; // % lateral slide for backdrop flats
// ---------------------------------------------------------------------------------------------

const foreL = document.querySelector('[data-fore-l]');
const foreR = document.querySelector('[data-fore-r]');
const midL = document.querySelector('[data-mid-l]');
const midR = document.querySelector('[data-mid-r]');
const backL = document.querySelector('[data-back-l]');
const backR = document.querySelector('[data-back-r]');
const center = document.querySelector('[data-center]');
const openEl = document.querySelector('[data-open]');

// Start slightly parted so the lit vignette peeks through at scroll 0
gsap.set(foreL, { xPercent: -12 });
gsap.set(foreR, { xPercent: 12 });
gsap.set(midL, { xPercent: -18 });
gsap.set(midR, { xPercent: 18 });
gsap.set(backL, { xPercent: -24 });
gsap.set(backR, { xPercent: 24 });
gsap.set(center, { scale: 0.9, opacity: 0.55 });

const tl = gsap.timeline({
  defaults: { ease: 'power1.inOut' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      openEl.textContent = `${String(Math.round(self.progress * 100)).padStart(2, '0')}% OPEN`;
    },
  },
});

tl.to(foreL, { xPercent: -FORE_TRAVEL, duration: 0.75 }, 0)
  .to(foreR, { xPercent: FORE_TRAVEL, duration: 0.75 }, 0)
  .to(midL, { xPercent: -MID_TRAVEL, duration: 0.88 }, 0.06)
  .to(midR, { xPercent: MID_TRAVEL, duration: 0.88 }, 0.06)
  .to(backL, { xPercent: -BACK_TRAVEL, duration: 0.94 }, 0.12)
  .to(backR, { xPercent: BACK_TRAVEL, duration: 0.94 }, 0.12)
  .to(center, { scale: 1, opacity: 1, duration: 0.8 }, 0.15);
