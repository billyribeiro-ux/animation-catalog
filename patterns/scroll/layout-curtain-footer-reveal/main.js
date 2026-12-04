/**
 * Curtain footer reveal. The footer is a fully composed, fixed layer parked behind the
 * document (z-index 0); the article above it is opaque and stacked over it. A transparent
 * spacer after the article is the last stretch of the page: while it scrolls through the
 * viewport, the article slides away above it like a rising curtain and the footer is
 * unveiled underneath. A scrubbed tween gives the footer copy a small parallax rise so the
 * unveiling feels carried, not static.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.6; // seconds the footer's rise lags behind the scroll
const FOOTER_RISE = 16; // percent the footer copy drifts before the curtain carries it into place
// ---------------------------------------------------------------------------------------------

// Starting state: the footer copy sits slightly low until the curtain lifts it home.
gsap.set('.footer-inner', { yPercent: FOOTER_RISE });

const timeline = gsap.timeline({
  defaults: { ease: 'none' },
  scrollTrigger: {
    // The reveal window is exactly the spacer's trip across the viewport.
    trigger: '.reveal-space',
    start: 'top bottom',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

timeline.to('.footer-inner', { yPercent: 0, ease: 'power1.out', duration: 1 }, 0);
