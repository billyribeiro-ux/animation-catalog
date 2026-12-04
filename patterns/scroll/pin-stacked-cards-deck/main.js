/**
 * Stacked cards deck: every full-bleed card is sticky at the top of the viewport, so once a
 * card arrives it pins in place and the next card slides up over it. While a card is being
 * covered it scales back and dims, which reads as depth in a physical deck.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const RECEDE_SCALE = 0.92; // scale a card shrinks to while the next one covers it
const DIM = 0.55; // overlay opacity a covered card settles at
// ---------------------------------------------------------------------------------------------

const cards = [...document.querySelectorAll('[data-card]')];

cards.forEach((card, index) => {
  const next = cards[index + 1];
  if (!next) return;
  const cover = { trigger: next, start: 'top bottom', end: 'top top', scrub: true };
  gsap.to(card, { scale: RECEDE_SCALE, transformOrigin: 'center top', ease: 'none', scrollTrigger: cover });
  gsap.to(card.querySelector('[data-dim]'), { opacity: DIM, ease: 'none', scrollTrigger: { ...cover } });
});
