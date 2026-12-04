/**
 * Underline center expand: the rule under a link is scaled to nothing and anchored at its
 * centre, so on hover it blooms outward symmetrically in both directions at once. Once drawn
 * it holds with a slow opacity breath, and leaving plays the same film backwards, folding the
 * line back into the middle instead of retreating to one side.
 */

import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const EXPAND = 2.2; // seconds for the rule to expand from the centre to full width
const EXPAND_EASE = 'power2.inOut';
const PULSE = 1.2; // seconds for one half of the resting breath (dim, then back)
const PULSE_TO = 0.5; // opacity the rule breathes down to while hovered
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

document.querySelectorAll('.expand-link').forEach((link) => {
  const rule = link.querySelector('[data-rule]');
  const timeline = gsap.timeline({ paused: true });
  timeline
    .fromTo(rule, { scaleX: 0 }, { scaleX: 1, duration: EXPAND, ease: EXPAND_EASE })
    .to(rule, { opacity: PULSE_TO, duration: PULSE, ease: 'sine.inOut', yoyo: true, repeat: -1 }, EXPAND);

  link.addEventListener('pointerenter', () => {
    if (reduced) timeline.progress(1);
    else timeline.play();
  });
  link.addEventListener('pointerleave', () => {
    if (reduced) timeline.progress(0);
    else timeline.reverse();
  });
});
