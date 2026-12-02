/**
 * Blur scale out. Each picture is crisp until its top edge reaches the top of the viewport, then
 * a scrubbed tween shrinks it, defocuses it and fades it while it scrolls out. The tween spans
 * a share of the card's own height, so short and tall cards leave at the same rate.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.6; // seconds the exit lags behind the scroll
const EXIT = 0.75; // share of the card's height over which it dissolves, once its top has left
const SCALE = 0.84; // scale of the card when the exit is complete
const BLUR = 14; // px of blur when the exit is complete
const ALPHA = 0.2; // opacity when the exit is complete; a ghost stays visible until it is gone
// ---------------------------------------------------------------------------------------------

document.querySelectorAll('[data-exit]').forEach((card) => {
  gsap.to(card, {
    scale: SCALE,
    filter: `blur(${BLUR}px)`,
    autoAlpha: ALPHA,
    ease: 'none',
    scrollTrigger: {
      trigger: card,
      start: 'top top',
      end: () => `+=${card.offsetHeight * EXIT}`,
      scrub: SCRUB,
      invalidateOnRefresh: true,
    },
  });
});
