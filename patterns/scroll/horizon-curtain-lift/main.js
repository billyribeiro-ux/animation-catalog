/**
 * Horizon curtain lift. A minimalist dark horizon band with a luminous amber leading edge
 * covers the pinned stage at scroll 0 (leaving a quiet sliver of daylight underneath) and
 * lifts smoothly upward from bottom to top on scroll, uncovering a sunlit editorial grid
 * that subtly settles into scale as the curtain clears.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.85; // seconds the curtain lift lags behind the scroll
const START_PEEK = -10; // initial yPercent of the curtain so a daylight sliver peeks at scroll 0
const GRID_SCALE_START = 0.96; // subtle settle scale of the uncovered editorial grid
// ---------------------------------------------------------------------------------------------

const track = document.querySelector('[data-track]');
const curtain = document.querySelector('[data-curtain]');
const editorial = document.querySelector('[data-editorial]');
const altitudeEl = document.querySelector('[data-altitude]');
const exposedEl = document.querySelector('[data-exposed]');

gsap.set(curtain, { yPercent: START_PEEK });
gsap.set(editorial, { scale: GRID_SCALE_START });

const timeline = gsap.timeline({
  defaults: { ease: 'none', duration: 1 },
  scrollTrigger: {
    trigger: track,
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const pct = Math.round(self.progress * 100);
      altitudeEl.textContent = `Altitude ${String(pct).padStart(3, '0')}%`;
      exposedEl.textContent = `Horizon Cleared · ${pct}%`;
    },
  },
});

timeline
  .to(curtain, { yPercent: -102, ease: 'power1.inOut' }, 0)
  .to(editorial, { scale: 1, ease: 'power2.out' }, 0);
