/**
 * Underline draw left: a hairline rule under a link draws itself from left to right while the
 * pointer is on the link, then rests with a faint ink glint travelling along it; when the
 * pointer leaves, the draw is reversed with the origin flipped to the right, so the line
 * collapses toward the right edge and the direction of travel never doubles back.
 */

import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DRAW = 1.9; // seconds for the line to draw in from the left
const GLINT = 2.6; // seconds for one pass of the glint along the resting line
const DRAW_EASE = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

document.querySelectorAll('.draw-link').forEach((link) => {
  const rule = link.querySelector('[data-rule]');
  const timeline = gsap.timeline({ paused: true });
  timeline
    .fromTo(rule, { scaleX: 0 }, { scaleX: 1, duration: DRAW, ease: DRAW_EASE })
    .fromTo(
      rule,
      { backgroundPosition: '0px 0px' },
      {
        backgroundPosition: () => `${-rule.offsetWidth}px 0px`,
        duration: GLINT,
        ease: 'none',
        repeat: -1,
      },
      DRAW
    );

  link.addEventListener('pointerenter', () => {
    if (reduced) {
      timeline.progress(1);
      return;
    }
    gsap.set(rule, { transformOrigin: 'left center' });
    timeline.play();
  });
  link.addEventListener('pointerleave', () => {
    if (reduced) {
      timeline.progress(0);
      return;
    }
    gsap.set(rule, { transformOrigin: 'right center' });
    timeline.reverse();
  });
});
