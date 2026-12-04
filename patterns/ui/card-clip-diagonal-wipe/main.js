/**
 * Diagonal clip-path wipe. Each card keeps a second, colour-inverted copy of its content
 * under a clip-path polygon; on hover the polygon's slanted leading edge sweeps across the
 * card, so the inverted title appears exactly at the moving edge. Both copies drift a few
 * pixels with the pointer for depth.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SWEEP = 1.6; // seconds for the accent panel to cross the card
const RETURN = 0.85; // seconds for the panel to retreat when the pointer leaves
const PARALLAX = 9; // px the card copy drifts with the pointer
// ---------------------------------------------------------------------------------------------

const CLOSED = 'polygon(-5% 0%, -5% 0%, -40% 100%, -40% 100%)';
const OPEN = 'polygon(-5% 0%, 172% 0%, 137% 100%, -40% 100%)';
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

document.querySelectorAll('[data-card]').forEach((card) => {
  const accent = card.querySelector('.face.accent');
  const img = card.querySelector('.face:not(.accent) img');
  const bodies = card.querySelectorAll('.body');
  const baseBody = bodies[0];
  const accentBody = bodies[1];
  const xBase = gsap.quickTo(baseBody, 'x', { duration: 0.7, ease: 'power3' });
  const yBase = gsap.quickTo(baseBody, 'y', { duration: 0.7, ease: 'power3' });
  const xAccent = gsap.quickTo(accentBody, 'x', { duration: 0.7, ease: 'power3' });
  const yAccent = gsap.quickTo(accentBody, 'y', { duration: 0.7, ease: 'power3' });

  gsap.set(accent, { clipPath: CLOSED });
  if (reduced) {
    gsap.set(accent, { clipPath: OPEN });
    return;
  }

  card.addEventListener('mouseenter', () => {
    gsap.to(accent, { clipPath: OPEN, duration: SWEEP, ease: 'power2.inOut', overwrite: true });
    gsap.to(img, { scale: 1.07, x: 8, duration: SWEEP, ease: 'power2.out', overwrite: 'auto' });
  });
  card.addEventListener('mouseleave', () => {
    gsap.to(accent, { clipPath: CLOSED, duration: RETURN, ease: 'power3.inOut', overwrite: true });
    gsap.to(img, { scale: 1, x: 0, duration: RETURN, ease: 'power3.out', overwrite: 'auto' });
    xBase(0);
    yBase(0);
    xAccent(0);
    yAccent(0);
  });
  card.addEventListener('pointermove', (event) => {
    const box = card.getBoundingClientRect();
    const px = (event.clientX - box.left) / box.width - 0.5;
    const py = (event.clientY - box.top) / box.height - 0.5;
    xBase(px * -PARALLAX);
    yBase(py * -PARALLAX * 0.6);
    xAccent(px * PARALLAX);
    yAccent(py * PARALLAX * 0.6);
  });
});
