/**
 * Hover corner icon: winds a circular brass medallion into the top-right corner on hover
 * with a springy spin-in, counter-rotating inner arrow, continuous orbital ring text and
 * subtle plate zoom.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.35; // seconds for the corner medallion to spin in
const SPIN_DEG = -360; // initial rotation wind-up on the medallion
const EASE = 'power2.inOut';
const RING_SPEED = 85; // degrees per second for the orbital ring while hovered
const IMAGE_ZOOM = 1.07; // subtle scale on the underlying image
// ---------------------------------------------------------------------------------------------

document.querySelectorAll('[data-corner-card]').forEach((card) => {
  const img = card.querySelector('img');
  const scrim = card.querySelector('[data-scrim]');
  const bracket = card.querySelector('[data-bracket]');
  const badge = card.querySelector('[data-badge]');
  const ring = card.querySelector('[data-ring]');
  const arrow = card.querySelector('[data-arrow]');
  const copy = card.querySelector('[data-copy]');

  gsap.set(badge, { scale: 0.12, rotation: SPIN_DEG, opacity: 0, transformOrigin: '50% 50%' });
  gsap.set(arrow, { rotation: 240, scale: 0.35, transformOrigin: '50% 50%' });
  gsap.set(copy, { y: 12 });

  const spinLoop = gsap.to(ring, {
    rotation: 360,
    duration: 360 / RING_SPEED,
    ease: 'none',
    repeat: -1,
    paused: true,
    transformOrigin: '50% 50%',
  });

  const tl = gsap.timeline({ paused: true });
  tl.to(bracket, { scale: 0.4, opacity: 0, duration: 0.4, ease: 'power2.in' }, 0)
    .to(badge, { scale: 1, rotation: 0, opacity: 1, duration: DURATION, ease: EASE }, 0.05)
    .to(arrow, { rotation: 0, scale: 1, duration: DURATION * 0.9, ease: 'power2.out' }, 0.18)
    .to(img, { scale: IMAGE_ZOOM, duration: DURATION, ease: 'power2.inOut' }, 0)
    .to(scrim, { opacity: 0.92, duration: DURATION * 0.85, ease: 'power2.out' }, 0)
    .to(copy, { y: 0, duration: DURATION * 0.85, ease: 'power3.out' }, 0.15);

  card.addEventListener('pointerenter', () => {
    tl.timeScale(1).play();
    spinLoop.play();
  });

  card.addEventListener('pointerleave', () => {
    tl.timeScale(1.4).reverse();
    spinLoop.pause();
  });
});
