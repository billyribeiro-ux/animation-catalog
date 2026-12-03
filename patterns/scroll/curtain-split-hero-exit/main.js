/**
 * Curtain split hero exit: duplicate clipped hero halves split cleanly along the horizontal
 * equator and slide upward and downward on scroll to unveil the feature brief underneath.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.85; // seconds the split curtains lag behind scroll
const EXIT_PERCENT = 54; // viewport-height percentage each half travels to clear the stage
const BRIEF_START_SCALE = 0.92; // initial scale of the brief before the curtains finish parting
// ---------------------------------------------------------------------------------------------

const topCurtain = document.querySelector('[data-curtain-top]');
const bottomCurtain = document.querySelector('[data-curtain-bottom]');
const brief = document.querySelector('[data-brief]');
const pctEl = document.querySelector('[data-pct]');

// Initial states set outside the scrubbed timeline.
gsap.set(topCurtain, { yPercent: 0 });
gsap.set(bottomCurtain, { yPercent: 0 });
gsap.set(brief, { scale: BRIEF_START_SCALE, opacity: 0.4 });

const tl = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      pctEl.textContent = `${String(Math.round(self.progress * 100)).padStart(3, '0')}% OPEN`;
    },
  },
});

tl.to(topCurtain, { yPercent: -EXIT_PERCENT, ease: 'power1.inOut', duration: 0.94 }, 0.03)
  .to(bottomCurtain, { yPercent: EXIT_PERCENT, ease: 'power1.inOut', duration: 0.94 }, 0.03)
  .to(brief, { scale: 1, opacity: 1, ease: 'power2.out', duration: 0.88 }, 0.08);
