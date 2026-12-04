/**
 * Horizontal track gallery: the section pins while the page scrolls and one scrubbed
 * tween slides a wide flex track leftwards, so vertical scroll is spent on horizontal
 * travel. The distance is measured from the track, and both the tween and the pin
 * re-measure on refresh so resize keeps the last frame exact.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1; // seconds the track lags behind the scroll; keep short so it settles fast
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const track = document.querySelector('[data-panel]');
const fill = document.querySelector('[data-fill]');

const travel = () => track.scrollWidth - window.innerWidth;

gsap.to(track, {
  x: () => -travel(),
  ease: 'none',
  scrollTrigger: {
    trigger: stage,
    start: 'top top',
    end: () => `+=${travel()}`,
    pin: true,
    scrub: SCRUB,
    invalidateOnRefresh: true,
    onUpdate(self) {
      gsap.set(fill, { scaleX: self.progress });
    },
  },
});
