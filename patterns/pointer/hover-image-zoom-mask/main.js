/**
 * Circular mask expansion with a slow zoom.
 *
 * Each plate has a greyscale base image and a full-colour copy above it, clipped to a
 * circle of radius zero. On hover the circle is pinned to the pointer's entry point and
 * tweened until it swallows the frame, while both layers scale up a touch so the image
 * breathes. On leave the circle collapses back into the last entry point.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const ZOOM = 1.07; // scale both layers reach while hovered
const OPEN = 1.7; // seconds for the colour circle to swallow the frame
const CLOSE = 0.85; // seconds for the circle to collapse on leave
const OPEN_EASE = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

document.querySelectorAll('.study').forEach((study) => {
  const frame = study.querySelector('.frame');
  const base = study.querySelector('.base');
  const tint = study.querySelector('.tint');
  const point = { x: 50, y: 50 };

  const at = (radius) => `circle(${radius}% at ${point.x.toFixed(1)}% ${point.y.toFixed(1)}%)`;

  study.addEventListener('mouseenter', (event) => {
    const r = frame.getBoundingClientRect();
    point.x = ((event.clientX - r.left) / r.width) * 100;
    point.y = ((event.clientY - r.top) / r.height) * 100;
    gsap.killTweensOf([tint, base]);
    gsap.fromTo(tint, { clipPath: at(0) }, { clipPath: at(120), duration: OPEN, ease: OPEN_EASE });
    gsap.to([base, tint], { scale: ZOOM, duration: OPEN + 0.6, ease: 'power1.out' });
  });

  study.addEventListener('mouseleave', () => {
    gsap.killTweensOf([tint, base]);
    gsap.to(tint, { clipPath: at(0), duration: CLOSE, ease: 'power2.in' });
    gsap.to([base, tint], { scale: 1, duration: 1.1, ease: 'power2.out' });
  });
});
