/**
 * Perspective lift: the print card sits on a CSS perspective stage. The pointer sets a
 * target tilt (rotateX / rotateY), a z-axis lift and a scale; gsap.quickTo eases toward
 * those targets so the plate feels weighted, and the cast shadow underneath spreads,
 * softens and slides as the card rises off the page.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const TILT = 8; // degrees of tilt at the card edges
const LIFT = 64; // px the card travels toward the viewer
const SCALE = 1.04; // hover scale of the plate
const FOLLOW = 0.55; // seconds the card takes to catch up with the pointer
const SHADOW_SPREAD = 1.14; // shadow scale while lifted
const SHADOW_DROP = 18; // px the shadow slides down while lifted
// ---------------------------------------------------------------------------------------------

const zone = document.querySelector('[data-zone]');
const card = zone.querySelector('.card');
const shadow = zone.querySelector('[data-shadow]');

const tiltX = gsap.quickTo(card, 'rotationX', { duration: FOLLOW, ease: 'power3.out' });
const tiltY = gsap.quickTo(card, 'rotationY', { duration: FOLLOW, ease: 'power3.out' });
const lift = gsap.quickTo(card, 'z', { duration: FOLLOW, ease: 'power3.out' });
const grow = gsap.quickTo(card, 'scale', { duration: FOLLOW, ease: 'power3.out' });
const shadowScale = gsap.quickTo(shadow, 'scale', { duration: FOLLOW, ease: 'power3.out' });
const shadowDrop = gsap.quickTo(shadow, 'y', { duration: FOLLOW, ease: 'power3.out' });
const shadowFade = gsap.quickTo(shadow, 'opacity', { duration: FOLLOW, ease: 'power3.out' });

function move(event) {
  const box = zone.getBoundingClientRect();
  const nx = ((event.clientX - box.left) / box.width) * 2 - 1;
  const ny = ((event.clientY - box.top) / box.height) * 2 - 1;
  tiltX(-ny * TILT);
  tiltY(nx * TILT * 1.3);
  lift(LIFT);
  grow(SCALE);
  shadowScale(SHADOW_SPREAD);
  shadowDrop(SHADOW_DROP);
  shadowFade(0.85);
}

function rest() {
  tiltX(0);
  tiltY(0);
  lift(0);
  grow(1);
  shadowScale(0.98);
  shadowDrop(0);
  shadowFade(0.5);
}

zone.addEventListener('pointerenter', move);
zone.addEventListener('pointermove', move);
zone.addEventListener('pointerleave', rest);
