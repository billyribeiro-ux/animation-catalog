/**
 * Cards rise into place in sequence as they scroll into view. Cards that enter the viewport
 * together share one staggered timeline, so a row arrives as a wave: each card starts low and
 * slightly tilted, fades up, and settles a beat after the one before it.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const RISE = 80; // px each card starts below its place
const TILT = 5; // degrees each card starts rotated, about its bottom edge
const DURATION = 1.2; // seconds for one card to arrive
const STAGGER = 0.18; // seconds between cards that enter together
const FADE = 0.65; // seconds for a card to reach full opacity, so it is readable before it lands
const EASE = 'power2.out';
const START = 'top 90%'; // a card begins when its top crosses 90% of the viewport height
// ---------------------------------------------------------------------------------------------

const cards = gsap.utils.toArray('[data-card]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function enter(batch) {
  gsap
    .timeline()
    .to(batch, { autoAlpha: 1, duration: FADE, ease: 'power1.out', stagger: STAGGER }, 0)
    .to(batch, { y: 0, rotation: 0, duration: DURATION, ease: EASE, stagger: STAGGER }, 0);
}

if (!reduced) {
  // Parked low, tilted and transparent until the card crosses the start line.
  gsap.set(cards, { y: RISE, rotation: TILT, autoAlpha: 0, transformOrigin: '50% 100%' });
  ScrollTrigger.batch(cards, { start: START, once: true, onEnter: enter });
  // Keyboard focus can reach a card before it scrolls in; a focused card is never left invisible.
  cards.forEach((card) => card.addEventListener('focusin', () => enter([card])));
}
