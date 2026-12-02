/**
 * Ken Burns on scroll. Every picture sits in an overflow-hidden window and is scaled and
 * panned by a scrubbed tween, so the scroll position is the playhead of a slow zoom, a slow
 * zoom-out or a pan. Each picture gets its own move, and a move may span a whole sticky
 * section or just the picture's pass through the viewport.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.2; // seconds the move lags behind the scroll
const DEFAULTS = { start: 'top bottom', end: 'bottom top' }; // a plate's pass through the viewport
// One move per picture: scale first, then the pan as percentages of the picture's own size.
// A pan is safe while it stays below (scale - 1) / 2, or the window shows an edge.
const MOVES = {
  sun: { from: { scale: 1, xPercent: 0, yPercent: 0 }, to: { scale: 1.26, xPercent: -7, yPercent: 5 }, trigger: '.essay', start: 'top top', end: 'bottom bottom' },
  dunes: { from: { scale: 1.32, xPercent: 5, yPercent: -4 }, to: { scale: 1, xPercent: 0, yPercent: 0 } },
  arcs: { from: { scale: 1.2, xPercent: -7, yPercent: 3 }, to: { scale: 1.2, xPercent: 7, yPercent: -3 } },
};
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

if (!reduced) {
  gsap.utils.toArray('[data-burn]').forEach((picture) => {
    const move = MOVES[picture.dataset.burn];
    gsap.fromTo(picture, { ...move.from }, {
      ...move.to,
      ease: 'none',
      scrollTrigger: {
        trigger: move.trigger ?? picture.closest('figure'),
        start: move.start ?? DEFAULTS.start,
        end: move.end ?? DEFAULTS.end,
        scrub: SCRUB,
        invalidateOnRefresh: true,
      },
    });
  });
}
