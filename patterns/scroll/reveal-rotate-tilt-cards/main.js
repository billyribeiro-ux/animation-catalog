/**
 * RotateX tilt entrance. Each card enters lying back at a subtle 3D tilt, hanging slightly
 * below its seat, and flattens onto the plane as its cell scrolls into view. ScrollTrigger
 * measures the untransformed cell, never the rotated card, so the scrub window stays put.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const TILT = 24; // degrees of rotateX tilt a card enters with (hinged at its bottom edge)
const DROP = 72; // px the card hangs below its seat at entry
const START = 'top 96%'; // a cell begins flattening as its top enters the viewport
const END = 'top 48%'; // ... and the card lies flat by the time its top reaches mid-screen
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

document.querySelectorAll('[data-cell]').forEach((cell) => {
  const card = cell.querySelector('[data-card]');

  if (reduced) {
    return;
  }

  gsap
    .timeline({ scrollTrigger: { trigger: cell, start: START, end: END, scrub: true } })
    .fromTo(
      card,
      { rotationX: TILT, y: DROP, autoAlpha: 0, transformOrigin: '50% 100%' },
      { rotationX: 0, y: 0, autoAlpha: 1, ease: 'power2.out', duration: 1 },
      0
    );
});
