/**
 * Split Panel Swap.
 *
 * The left editorial text column slides upward while the right visual column—stacked in
 * reverse DOM order—slides downward in exact counter-motion on scroll, swapping three
 * paired case studies across a central seam.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.7; // seconds the counter-sliding panels lag behind scroll
const SLIDE_COUNT = 3; // number of paired case studies
// ---------------------------------------------------------------------------------------------

const leftStack = document.querySelector('[data-left-stack]');
const rightStack = document.querySelector('[data-right-stack]');
const readout = document.querySelector('[data-case-readout]');

const maxShiftPct = ((SLIDE_COUNT - 1) / SLIDE_COUNT) * 100;

// Set initial counter-aligned pose before building the timeline:
// Left starts at slide 1 (top = 0%), right starts at slide 1 (bottom of reversed stack = -66.667%).
gsap.set(leftStack, { yPercent: 0 });
gsap.set(rightStack, { yPercent: -maxShiftPct });

const state = { progress: 0 };

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

timeline
  .to(leftStack, { yPercent: -maxShiftPct, ease: 'none' }, 0)
  .to(rightStack, { yPercent: 0, ease: 'none' }, 0)
  .to(
    state,
    {
      progress: 1,
      ease: 'none',
      onUpdate() {
        const idx = Math.min(SLIDE_COUNT, Math.max(1, Math.round(state.progress * (SLIDE_COUNT - 1)) + 1));
        readout.textContent = `${String(idx).padStart(2, '0')} / ${String(SLIDE_COUNT).padStart(2, '0')}`;
      },
    },
    0,
  );
