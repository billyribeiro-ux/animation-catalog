/**
 * Hero exit pin, fade and parallax.
 * The sticky hero stays pinned across its wrapper while scroll scrubs the backdrop upward
 * with parallax, scales it slightly, and fades the hero typography out as the next section rises.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.8; // seconds the exit lags behind scroll
const PARALLAX_Y = -14; // percent the hero backdrop travels upward
const COPY_Y = -70; // px the headline lifts as it fades
const SCALE_END = 1.12; // final backdrop scale
// ---------------------------------------------------------------------------------------------

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-hero-wrap]',
    start: 'top top',
    end: 'bottom top',
    scrub: SCRUB,
  },
});

timeline
  .to('[data-hero-media]', { yPercent: PARALLAX_Y, scale: SCALE_END, opacity: 0.2 }, 0)
  .to('[data-hero-body]', { y: COPY_Y, opacity: 0, duration: 0.65 }, 0)
  .to('[data-hero-top]', { y: -24, opacity: 0, duration: 0.45 }, 0);
