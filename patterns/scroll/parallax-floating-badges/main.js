/**
 * Parallax Floating Badges.
 * Eight typographic skill pills float upward at distinct parallax speeds with gentle
 * opposing rotation on scroll.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.8; // seconds the parallax drift lags behind scroll
const SPEEDS = [-140, -240, -190, -290, -220, -160, -260, -180]; // vertical travel in px
const ROTATIONS = [-10, 12, 8, -14, -9, 11, 13, -8]; // end rotation in degrees
// ---------------------------------------------------------------------------------------------

const badges = gsap.utils.toArray('[data-badge]');

badges.forEach((badge, i) => {
  gsap.set(badge, { y: -SPEEDS[i] * 0.45, rotation: -ROTATIONS[i] * 0.6 });
});

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

badges.forEach((badge, i) => {
  timeline.to(
    badge,
    {
      y: SPEEDS[i] * 0.75,
      rotation: ROTATIONS[i],
    },
    0
  );
});
