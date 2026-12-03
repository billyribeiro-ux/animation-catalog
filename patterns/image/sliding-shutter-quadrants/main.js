/**
 * Four dark shutter panels slide outward in clockwise sequence (top-left, top-right,
 * bottom-right, bottom-left) to uncover a centered square photograph on scroll.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const PANEL_DURATION = 0.4; // share of timeline each quadrant takes to slide out
const SCRUB = 0.8; // seconds the shutter lags behind scroll
// ---------------------------------------------------------------------------------------------

const q1 = document.querySelector('[data-q="1"]');
const q2 = document.querySelector('[data-q="2"]');
const q3 = document.querySelector('[data-q="3"]');
const q4 = document.querySelector('[data-q="4"]');
const statusEl = document.querySelector('[data-status]');

gsap.set([q1, q2, q3, q4], { xPercent: 0, yPercent: 0 });

const step = (1 - PANEL_DURATION) / 3;

const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const open = Math.min(4, Math.round(self.progress * 4));
      statusEl.textContent = `0${open} / 04 OPEN`;
    },
  },
});

timeline
  .to(q1, { yPercent: -102, duration: PANEL_DURATION, ease: 'power3.inOut' }, 0)
  .to(q2, { xPercent: 102, duration: PANEL_DURATION, ease: 'power3.inOut' }, step)
  .to(q3, { yPercent: 102, duration: PANEL_DURATION, ease: 'power3.inOut' }, step * 2)
  .to(q4, { xPercent: -102, duration: PANEL_DURATION, ease: 'power3.inOut' }, step * 3);
