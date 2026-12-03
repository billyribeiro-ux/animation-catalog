/**
 * Sticky header shrink logo.
 *
 * A sticky top bar compresses its surface height, scales its wordmark and monogram smoothly
 * from the left anchor, and fades its edition subtitle as the article scrolls underneath.
 * A second progress rule tracks reading completion across the full document.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.45; // seconds the header shrink trails scroll
const SHRINK_DISTANCE = 540; // pixels of scroll over which the header compresses completely
const HEADER_MAX = 164; // expanded header height in px
const HEADER_MIN = 62; // compact sticky header height in px
const LOGO_MIN_SCALE = 0.42; // final scale of the wordmark and monogram
// ---------------------------------------------------------------------------------------------

const surface = document.querySelector('[data-surface]');
const brand = document.querySelector('[data-brand]');
const sub = document.querySelector('[data-sub]');
const rail = document.querySelector('[data-rail]');

gsap.set(surface, { height: HEADER_MAX, backgroundColor: '#f5f2eb', boxShadow: '0 0 0 rgba(20, 19, 17, 0)' });
gsap.set(brand, { scale: 1, y: -8 });
gsap.set(sub, { opacity: 1, y: 0 });
gsap.set(rail, { scaleX: 0 });

const shrinkTimeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: document.documentElement,
    start: 'top top',
    end: `+=${SHRINK_DISTANCE}`,
    scrub: SCRUB,
  },
});

shrinkTimeline
  .to(
    surface,
    {
      height: HEADER_MIN,
      backgroundColor: 'rgba(245, 242, 235, 0.94)',
      boxShadow: '0 10px 30px rgba(20, 19, 17, 0.08)',
    },
    0,
  )
  .to(brand, { scale: LOGO_MIN_SCALE, y: 0 }, 0)
  .to(sub, { opacity: 0, y: -12, duration: 0.45 }, 0);

// Reading progress hairline spans the entire scrollable document.
gsap.to(rail, {
  scaleX: 1,
  ease: 'none',
  scrollTrigger: {
    trigger: document.documentElement,
    start: 'top top',
    end: 'bottom bottom',
    scrub: 0.25,
  },
});
