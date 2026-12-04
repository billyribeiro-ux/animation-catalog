/**
 * Stroke to fill wipe: the headline is rendered twice — an outline-only copy on top of an
 * identical solid copy whose clip window is closed from the bottom. On hover the solid copy's
 * window opens upward line by line, so ink floods the glyphs from bottom to top while the
 * stroke keeps every edge crisp; on leave the ink drains back down the way it came.
 */

import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FILL = 2.3; // seconds for one line to fill from bottom to top
const STAGGER = 0.14; // seconds between the fills of successive lines
const EASE = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const wipe = document.querySelector('.wipe');
const fills = wipe.querySelectorAll('.wipe-copy.fill');
const timeline = gsap.timeline({ paused: true });
timeline.to(fills, { clipPath: 'inset(0% 0% 0% 0%)', duration: FILL, ease: EASE, stagger: STAGGER }, 0);

wipe.addEventListener('pointerenter', () => {
  if (reduced) timeline.progress(1);
  else timeline.play();
});
wipe.addEventListener('pointerleave', () => {
  if (reduced) timeline.progress(0);
  else timeline.reverse();
});
