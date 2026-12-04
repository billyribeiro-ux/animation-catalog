/**
 * Chapter title split. A chapter number and its title start snug against a central hairline
 * and slide apart horizontally as the page scrolls, while the hairline draws to full height
 * and an epigraph fades in beneath the settled spread. One scrubbed timeline over a tall
 * track maps scroll progress to the whole choreography.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.7; // seconds the choreography lags behind the scroll
const START_GAP_VW = 2.4; // vw gap each side of the hairline before the split
const SPREAD_VW = 20; // vw each half travels outward
const PART_TIME = 0.75; // share of the timeline spent sliding apart
// ---------------------------------------------------------------------------------------------

const num = document.querySelector('[data-num]');
const title = document.querySelector('[data-title]');
const hair = document.querySelector('[data-hair]');
const epigraph = document.querySelector('[data-epigraph]');
const bar = document.querySelector('[data-bar]');

// Anchor the two halves to the centre line, then push them out with x only.
gsap.set(num, { xPercent: -100, yPercent: -50, x: `-${START_GAP_VW}vw` });
gsap.set(title, { yPercent: -50, x: `${START_GAP_VW}vw` });
gsap.set(hair, { scaleY: 0.1, transformOrigin: '50% 50%' });
gsap.set(epigraph, { autoAlpha: 0, y: 14 });

const timeline = gsap.timeline({
  defaults: { ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      gsap.set(bar, { scaleX: self.progress });
    },
  },
});

timeline
  .fromTo(hair, { scaleY: 0.1 }, { scaleY: 1, duration: 0.55, ease: 'power1.inOut' }, 0)
  .fromTo(num, { x: `-${START_GAP_VW}vw` }, { x: `-${SPREAD_VW}vw`, duration: PART_TIME, ease: 'power2.inOut' }, 0.05)
  .fromTo(title, { x: `${START_GAP_VW}vw` }, { x: `${SPREAD_VW}vw`, duration: PART_TIME, ease: 'power2.inOut' }, 0.05)
  .fromTo(epigraph, { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: 0.22, ease: 'power1.out' }, 0.72);
