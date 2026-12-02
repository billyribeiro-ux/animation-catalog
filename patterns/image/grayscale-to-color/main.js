/**
 * Grayscale to colour. Every picture sits desaturated and slightly dimmed. Hovering a tile
 * tweens its filter back to full colour; leaving eases it back to black and white.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const ENTER = 0.8; // seconds the colour takes to return
const LEAVE = 0.5; // seconds it takes to withdraw again
const EASE = 'power2.out';
const REST = 'grayscale(1) brightness(0.9)'; // the resting filter; keep the same functions, in the same order
const LIVE = 'grayscale(0) brightness(1)';
// ---------------------------------------------------------------------------------------------

gsap.utils.toArray('.tile img').forEach((picture) => {
  picture.addEventListener('pointerenter', () => gsap.to(picture, { filter: LIVE, duration: ENTER, ease: EASE, overwrite: true }));
  picture.addEventListener('pointerleave', () => gsap.to(picture, { filter: REST, duration: LEAVE, ease: EASE, overwrite: true }));
});
