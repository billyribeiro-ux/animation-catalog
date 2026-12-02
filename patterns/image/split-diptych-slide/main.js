/**
 * Split diptych slide: two pixel-aligned halves of a photograph slide inward from opposite
 * edges on scroll and lock seamlessly at the center seam with a brief luminous flash line.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const START_OFFSET_PCT = 62; // initial outward slide offset per half (% of half width)
const LOCK_AT = 0.86; // scroll fraction (0–1) where both halves lock seamlessly together
const FLASH_PEAK = 0.91; // scroll fraction where the central join flash peaks
const SCRUB = 0.65; // seconds of scroll smoothing lag
// ---------------------------------------------------------------------------------------------

const leftHalf = document.querySelector('[data-left]');
const rightHalf = document.querySelector('[data-right]');
const edges = document.querySelectorAll('[data-edge]');
const flash = document.querySelector('[data-flash]');
const centerCopy = document.querySelector('[data-center-copy]');
const lockCaption = document.querySelector('[data-lock-caption]');
const gapEl = document.querySelector('[data-gap]');
const statusEl = document.querySelector('[data-status]');

// Explicit starting state prior to timeline creation.
gsap.set(leftHalf, { xPercent: -START_OFFSET_PCT });
gsap.set(rightHalf, { xPercent: START_OFFSET_PCT });
gsap.set(edges, { opacity: 1 });
gsap.set(flash, { opacity: 0, scaleY: 0.2, scaleX: 1 });
gsap.set(centerCopy, { autoAlpha: 1, scale: 1 });
gsap.set(lockCaption, { autoAlpha: 0, y: 12 });

const tl = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const p = self.progress;
      const moveFrac = Math.min(1, p / LOCK_AT);
      const remainPx = Math.round((1 - moveFrac) * 360);
      gapEl.textContent = `${String(remainPx).padStart(3, '0')} px`;
      statusEl.textContent =
        p < LOCK_AT - 0.04 ? 'CONVERGING' : p < 0.97 ? 'MERIDIAN LOCK FLASH' : 'REGISTERED PLATE';
    },
  },
});

// Slide both halves smoothly inward until they meet cleanly at LOCK_AT.
tl.to(leftHalf, { xPercent: 0, ease: 'power2.inOut', duration: LOCK_AT }, 0);
tl.to(rightHalf, { xPercent: 0, ease: 'power2.inOut', duration: LOCK_AT }, 0);
tl.to(centerCopy, { autoAlpha: 0, scale: 0.94, ease: 'power2.in', duration: LOCK_AT * 0.62 }, 0.14);
tl.to(edges, { opacity: 0, ease: 'power2.out', duration: 0.08 }, LOCK_AT - 0.04);

// Brief electric flash line along the center join right at lock-in, then settle off.
tl.to(
  flash,
  { opacity: 1, scaleY: 1, scaleX: 1.8, ease: 'power3.out', duration: FLASH_PEAK - LOCK_AT },
  LOCK_AT,
);
tl.to(
  flash,
  { opacity: 0, scaleX: 0.5, ease: 'power2.in', duration: 1 - FLASH_PEAK },
  FLASH_PEAK,
);
tl.to(lockCaption, { autoAlpha: 1, y: 0, ease: 'power2.out', duration: 0.12 }, LOCK_AT);
