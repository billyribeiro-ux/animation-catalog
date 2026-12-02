/**
 * Hover overlay wipe: sweeps a skewed accent color band across the image while simultaneously
 * unclipping a tinted editorial veil and revealing staggered project details behind it.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const WIPE_DURATION = 1.45; // total seconds for the color wipe choreography
const SKEW_DEG = -12; // slant of the leading accent band
const EASE = 'power2.inOut';
const IMAGE_SCALE = 1.07; // subtle image zoom beneath the overlay
// ---------------------------------------------------------------------------------------------

document.querySelectorAll('[data-wipe-card]').forEach((card) => {
  const img = card.querySelector('img');
  const veil = card.querySelector('[data-veil]');
  const band = card.querySelector('[data-band]');
  const items = [...card.querySelectorAll('[data-reveal]')];

  gsap.set(band, { xPercent: -130, skewX: SKEW_DEG });
  gsap.set(veil, { clipPath: 'inset(0% 100% 0% 0%)' });
  gsap.set(items, { y: 18, opacity: 0 });

  const tl = gsap.timeline({ paused: true });
  tl.to(band, { xPercent: 270, duration: WIPE_DURATION * 0.9, ease: EASE }, 0)
    .to(veil, { clipPath: 'inset(0% 0% 0% 0%)', duration: WIPE_DURATION * 0.82, ease: EASE }, WIPE_DURATION * 0.1)
    .to(img, { scale: IMAGE_SCALE, duration: WIPE_DURATION, ease: 'power2.out' }, 0)
    .to(items, { y: 0, opacity: 1, duration: 0.45, stagger: 0.06, ease: 'power3.out' }, WIPE_DURATION * 0.56);

  card.addEventListener('pointerenter', () => {
    tl.timeScale(1).play();
  });

  card.addEventListener('pointerleave', () => {
    tl.timeScale(1.35).reverse();
  });
});
