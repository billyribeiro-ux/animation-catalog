/**
 * Curtain colour wipe. A solid accent panel wipes across each card from the left, holds for
 * a beat while the artwork fades in underneath, then slides off the right edge. Both halves
 * of the wipe are scrubbed by the card's own traversal, so the reveal can be held mid-flight.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const COVER_AT = 0.42; // scrub progress when the curtain fully covers the card
const LEAVE_AT = 0.52; // scrub progress when the slide-off begins
const START = 'top 96%'; // a card's wipe begins as its top enters the viewport
const END = 'center 44%'; // ... and the card is fully revealed near mid-viewport
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

document.querySelectorAll('[data-entry]').forEach((entry) => {
  const card = entry.querySelector('[data-card]');
  const inner = entry.querySelector('[data-inner]');
  const curtain = entry.querySelector('[data-curtain]');

  if (reduced) {
    gsap.set(curtain, { scaleX: 0 });
    return;
  }

  gsap
    .timeline({ scrollTrigger: { trigger: card, start: START, end: END, scrub: true } })
    .fromTo(
      curtain,
      { scaleX: 0, transformOrigin: '0% 50%' },
      { scaleX: 1, ease: 'power2.inOut', duration: COVER_AT },
      0
    )
    .fromTo(inner, { autoAlpha: 0, y: 16 }, { autoAlpha: 1, y: 0, ease: 'power1.out', duration: 0.14 }, COVER_AT - 0.1)
    .to(
      curtain,
      { scaleX: 0, transformOrigin: '100% 50%', ease: 'power2.inOut', duration: 1 - LEAVE_AT },
      LEAVE_AT
    );
});
