/**
 * Oversized wordmark packs down into the navigation.
 *
 * The wordmark is rendered once, at its final navigation size, anchored top-left with a
 * transform-origin of 0 0. On load it is scaled up so the word fills the hero; a scrubbed
 * timeline walks that scale back to 1 as the hero scrolls away, so the mark lands pixel-
 * exact inside the compact fixed bar, which fades in as it settles. Transform-only, so the
 * shrink stays smooth even while the text is enormous.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCALE_MAX = 14; // upper bound for the giant state
const SIDE_PAD = 56; // breathing room around the giant wordmark, px
const NAV_FADE_AT = 0.62; // timeline second the navigation bar appears
const SCRUB = 0.7; // seconds the shrink lags behind the scroll
// ---------------------------------------------------------------------------------------------

const brand = document.querySelector('[data-brand]');
const nav = document.querySelector('[data-nav]');

document.fonts.ready.then(() => {
  const navWidth = brand.getBoundingClientRect().width; // measured at scale 1
  const giantScale = gsap.utils.clamp(3, SCALE_MAX, (window.innerWidth - SIDE_PAD) / navWidth);

  gsap.set(brand, { scale: giantScale });
  gsap.set(nav, { autoAlpha: 0 });

  const timeline = gsap.timeline({
    defaults: { ease: 'none' },
    scrollTrigger: {
      trigger: '.hero',
      start: 'top top',
      end: 'bottom top',
      scrub: SCRUB,
    },
  });

  timeline.to(brand, { scale: 1, duration: 0.8, ease: 'power2.inOut' }, 0);
  timeline.to('[data-copy], .hero .kicker, [data-cue]', { autoAlpha: 0, y: -30, duration: 0.4, ease: 'power1.in' }, 0.12);
  timeline.to(nav, { autoAlpha: 1, duration: 0.18 }, NAV_FADE_AT);
});
