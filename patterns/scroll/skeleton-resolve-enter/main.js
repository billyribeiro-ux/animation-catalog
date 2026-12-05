/**
 * Skeleton resolve enter.
 *
 * Each section arrives as a skeleton whose sheen sweeps with the scroll (the gradient
 * position is scrubbed, so the page still settles), then resolves: the placeholder lifts
 * away and the real card slides up into the exact space it held. Resolve happens as the
 * section's trigger range is crossed, one section per gesture.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.5; // seconds the section lags behind the scroll
const SHEEN_SHARE = 0.6; // first share of the range spent sweeping the skeleton
const RESOLVE_IN = 0.16; // share of the range the skeleton takes to leave
const RESOLVE_OUT = 0.24; // share of the range the card takes to arrive
const SHEEN_TRAVEL = 120; // background-position percent the sheen sweeps across
// ---------------------------------------------------------------------------------------------

gsap.utils.toArray('[data-block]').forEach((block) => {
  const skeleton = block.querySelector('[data-skel]');
  const sheen = block.querySelector('[data-sheen]');
  const content = block.querySelector('[data-content]');

  gsap.set(content, { autoAlpha: 0 });

  const timeline = gsap.timeline({
    defaults: { duration: 1 },
    scrollTrigger: {
      trigger: block,
      start: 'top 96%',
      end: 'bottom 25%',
      scrub: SCRUB,
    },
  });

  timeline.fromTo(
    sheen,
    { backgroundPosition: `${-SHEEN_TRAVEL}% 0%` },
    { backgroundPosition: `${SHEEN_TRAVEL}% 0%`, duration: SHEEN_SHARE, ease: 'none' },
    0
  );
  timeline.to(skeleton, { autoAlpha: 0, y: -14, duration: RESOLVE_IN, ease: 'power2.in' }, SHEEN_SHARE);
  timeline.fromTo(
    content,
    { autoAlpha: 0, y: 26 },
    { autoAlpha: 1, y: 0, duration: RESOLVE_OUT, ease: 'power3.out' },
    SHEEN_SHARE
  );
});
