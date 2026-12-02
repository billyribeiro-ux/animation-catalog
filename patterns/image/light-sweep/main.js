/**
 * Light sweep on image hover.
 *
 * Entering a plate sends a tilted primary specular beam and a trailing secondary reflection
 * across the artwork with screen blending, paired with a gentle scale lift and pointer-tracked
 * ambient sheen.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SWEEP_DURATION = 2.1; // seconds for the primary light beam to cross the image
const GLINT_DELAY = 0.52; // seconds before the secondary specular reflection follows
const SWEEP_ANGLE = 24; // tilt angle of the light band in degrees
const IMAGE_SCALE = 1.045; // subtle image zoom during hover inspection
const SHEEN_OPACITY = 0.96; // peak brightness of the primary specular band
// ---------------------------------------------------------------------------------------------

const cards = [...document.querySelectorAll('[data-sweep-card]')];

cards.forEach((card) => {
  const media = card.querySelector('.media');
  const img = card.querySelector('img');
  const beam = card.querySelector('.sweep-beam');
  const glint = card.querySelector('.sweep-glint');
  const wash = card.querySelector('.sheen-wash');
  const edge = card.querySelector('.sweep-edge');

  gsap.set(beam, { xPercent: -145, skewX: -SWEEP_ANGLE, opacity: 0 });
  gsap.set(glint, { xPercent: -180, skewX: -SWEEP_ANGLE, opacity: 0 });
  gsap.set([wash, edge], { opacity: 0 });

  let sweepTl = null;

  card.addEventListener('pointerenter', () => {
    if (sweepTl) sweepTl.kill();

    gsap.set(beam, { xPercent: -135, skewX: -SWEEP_ANGLE, opacity: 0 });
    gsap.set(glint, { xPercent: -165, skewX: -SWEEP_ANGLE, opacity: 0 });

    sweepTl = gsap.timeline();

    // Primary broad specular beam crosses steadily across the full width of the plate.
    sweepTl.to(beam, { xPercent: 280, duration: SWEEP_DURATION, ease: 'sine.inOut' }, 0);
    sweepTl.to(beam, { opacity: SHEEN_OPACITY, duration: 0.2, ease: 'power2.out' }, 0);
    sweepTl.to(beam, { opacity: 0, duration: 0.28, ease: 'power2.in' }, SWEEP_DURATION - 0.28);

    // Secondary crisp reflection trails slightly behind for varnished-glass depth.
    sweepTl.to(glint, { xPercent: 600, duration: SWEEP_DURATION * 0.9, ease: 'sine.inOut' }, GLINT_DELAY);
    sweepTl.to(glint, { opacity: SHEEN_OPACITY * 0.85, duration: 0.18, ease: 'power2.out' }, GLINT_DELAY);
    sweepTl.to(glint, { opacity: 0, duration: 0.26, ease: 'power2.in' }, GLINT_DELAY + SWEEP_DURATION * 0.9 - 0.26);

    // Gentle image lift and ambient surface highlight while hovered.
    gsap.to(img, { scale: IMAGE_SCALE, duration: 1.25, ease: 'power2.out', overwrite: 'auto' });
    gsap.to(wash, { opacity: 0.85, duration: 0.5, ease: 'power2.out', overwrite: 'auto' });
    gsap.to(edge, { opacity: 1, duration: 0.45, ease: 'power2.out', overwrite: 'auto' });
  });

  card.addEventListener('pointermove', (event) => {
    const rect = media.getBoundingClientRect();
    const hx = ((event.clientX - rect.left) / rect.width) * 100;
    const hy = ((event.clientY - rect.top) / rect.height) * 100;
    media.style.setProperty('--hx', `${hx.toFixed(1)}%`);
    media.style.setProperty('--hy', `${hy.toFixed(1)}%`);
  });

  card.addEventListener('pointerleave', () => {
    gsap.to(img, { scale: 1, duration: 0.75, ease: 'power3.out', overwrite: 'auto' });
    gsap.to([wash, edge], { opacity: 0, duration: 0.45, ease: 'power2.out', overwrite: 'auto' });
  });
});
