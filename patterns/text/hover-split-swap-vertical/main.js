/**
 * Split swap vertical: each index entry holds its label inside a clipped window with a
 * second, italic serif copy parked just below the fold. Hovering rolls the whole stack up by
 * one label height, so the upright label leaves through the top while the italic duplicate
 * rises from below; leaving runs the same film backwards.
 */

import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2.2; // seconds for the full roll; long enough to stay mid-flight while read
const EASE = 'power1.inOut'; // even curve so the roll reads at any point of its travel
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

document.querySelectorAll('.swap').forEach((link) => {
  const faces = link.querySelectorAll('.swap-face');
  const timeline = gsap.timeline({ paused: true });
  timeline.to(faces, { yPercent: -100, duration: DURATION, ease: EASE }, 0);

  link.addEventListener('pointerenter', () => {
    if (reduced) timeline.progress(1);
    else timeline.play();
  });
  link.addEventListener('pointerleave', () => {
    if (reduced) timeline.progress(0);
    else timeline.reverse();
  });
});
