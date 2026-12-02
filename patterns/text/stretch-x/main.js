/**
 * Stretch X: a pinned word starts squeezed into a narrow slab and, as the reader scrolls,
 * stretches sideways from its centre to span the page. Two things stretch together: a
 * horizontal scale on the element and the width axis of the variable font, so the letterforms
 * open from condensed to extended while the block grows.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SQUEEZED = { x: 0.4, y: 0.9, wdth: '75%' }; // scale and font width at the top of the section
const REST = { x: 1, y: 1, wdth: '100%' }; // halfway through the pin: natural proportions
const STRETCHED = { x: 1.68, y: 0.95, wdth: '125%' }; // when the pin releases: pulled wide
const SCRUB = 1.2; // seconds the stretch lags behind the scroll
const PIN_LENGTH = '200%'; // scroll distance spent stretching
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('[data-hero]');
const word = document.querySelector('[data-word]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// x and y are scales; wdth feeds the font's width axis through a custom property.
const pose = ({ x, y, wdth }) => ({ scaleX: x, scaleY: y, '--wdth': wdth });

document.fonts.ready.then(() => {
  if (reduced) {
    gsap.set(word, pose(REST));
    return;
  }

  gsap
    .timeline({
      defaults: { ease: 'power1.inOut', duration: 0.5 },
      scrollTrigger: {
        trigger: hero,
        start: 'top top',
        end: `+=${PIN_LENGTH}`,
        scrub: SCRUB,
        pin: true,
      },
    })
    .from(word, pose(SQUEEZED), 0)
    .fromTo(word, pose(REST), { ...pose(STRETCHED), immediateRender: false }, 0.5);
});
