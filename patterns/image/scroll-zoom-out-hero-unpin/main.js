/**
 * Zoom-out hero that unpins.
 *
 * The hero is sticky inside a tall wrapper. While it is pinned, a scrubbed timeline eases
 * the photo from a tight crop down to its natural scale and lets the headline drift up and
 * away. When the wrapper ends, the sticky hero releases on its own and the next chapter
 * pushes it off stage — the unpin is free, the zoom is the timeline.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.7; // seconds the motion lags behind the scroll
const SCALE_FROM = 1.55; // opening crop
const SCALE_TO = 1.02; // settled scale (kept above 1 to hide scaling edges)
const HEAD_DRIFT = -26; // yPercent the headline travels while the zoom settles
// ---------------------------------------------------------------------------------------------

gsap.set('.hero-media img', { scale: SCALE_FROM });

const timeline = gsap.timeline({
  defaults: { ease: 'none', duration: 1 },
  scrollTrigger: {
    trigger: '.hero-wrap',
    start: 'top top',
    end: 'bottom top',
    scrub: SCRUB,
  },
});

timeline
  .to('.hero-media img', { scale: SCALE_TO }, 0)
  .to('.hero-head', { yPercent: HEAD_DRIFT, autoAlpha: 0 }, 0)
  .to('.cue', { autoAlpha: 0 }, 0)
  .to('.hero-num', { autoAlpha: 0.4 }, 0);
