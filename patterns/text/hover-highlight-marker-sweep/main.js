/**
 * Highlight marker sweep: a warm highlighter swatch sits behind the text, scaled flat and
 * tilted like a felt pen. On hover it sweeps from left to right until the phrase is fully
 * marked, and on leave it retreats to the right. The swatch multiplies over the paper so the
 * ink of the letters stays crisp through the sweep.
 */

import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SWEEP = 2.6; // seconds for the swatch to cross the whole phrase
const SWEEP_EASE = 'power1.inOut';
const TILT = -1.2; // degrees of pen tilt on the swatch
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

document.querySelectorAll('[data-mark]').forEach((mark) => {
  const bg = mark.querySelector('.mark-bg');
  gsap.set(bg, { rotation: TILT });
  const timeline = gsap.timeline({ paused: true });
  timeline.fromTo(bg, { scaleX: 0 }, { scaleX: 1, duration: SWEEP, ease: SWEEP_EASE }, 0);

  mark.addEventListener('pointerenter', () => {
    if (reduced) timeline.progress(1);
    else timeline.play();
  });
  mark.addEventListener('pointerleave', () => {
    if (reduced) timeline.progress(0);
    else timeline.reverse();
  });
});
