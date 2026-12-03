/**
 * Tint overlay wipe. A duotone layer — the photograph in grayscale, multiplied over one
 * print colour — sits fully off-canvas to the left. Hovering slides it across the frame in
 * one slow pass with a hard leading edge; leaving slides it back out, so the image reads in
 * full colour again.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const WIPE_IN = 2.2; // seconds the tint takes to cross the frame on hover
const WIPE_OUT = 0.9; // seconds the retreat takes when the pointer leaves
const OFF = -101.5; // xPercent parking spot, far enough out to hide the edge
const EASE_INTO = 'power3.inOut';
const EASE_OUT = 'power3.in';
// ---------------------------------------------------------------------------------------------

const frame = document.querySelector('[data-frame]');
const tint = document.querySelector('[data-tint]');
const mode = document.querySelector('[data-mode]');

gsap.set(tint, { xPercent: OFF });

frame.addEventListener('mouseenter', () => {
  gsap.killTweensOf(tint);
  gsap.to(tint, { xPercent: 0, duration: WIPE_IN, ease: EASE_INTO });
  mode.textContent = 'Ochre duotone';
  gsap.fromTo(mode, { yPercent: 130 }, { yPercent: 0, duration: 0.45, ease: 'power2.out' });
});

frame.addEventListener('mouseleave', () => {
  gsap.killTweensOf(tint);
  gsap.to(tint, { xPercent: OFF, duration: WIPE_OUT, ease: EASE_OUT });
  mode.textContent = 'Full colour';
  gsap.fromTo(mode, { yPercent: 130 }, { yPercent: 0, duration: 0.45, ease: 'power2.out' });
});
