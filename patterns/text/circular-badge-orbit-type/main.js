/**
 * Circular badge orbit type: two concentric SVG textPath rings counter-rotate smoothly around
 * a shared center crosshair using GSAP svgOrigin transforms.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const OUTER_PERIOD = 14; // seconds for one full clockwise revolution of the outer ring
const INNER_PERIOD = 9.5; // seconds for one full counter-clockwise revolution of the inner ring
const CENTER = '260 260'; // SVG coordinate center for both orbital groups
// ---------------------------------------------------------------------------------------------

const outerRing = document.querySelector('[data-outer]');
const innerRing = document.querySelector('[data-inner]');
const cwReadout = document.querySelector('[data-cw]');
const ccwReadout = document.querySelector('[data-ccw]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

if (!reduced) {
  const outerTween = gsap.to(outerRing, {
    rotation: 360,
    svgOrigin: CENTER,
    duration: OUTER_PERIOD,
    ease: 'none',
    repeat: -1,
  });

  const innerTween = gsap.to(innerRing, {
    rotation: -360,
    svgOrigin: CENTER,
    duration: INNER_PERIOD,
    ease: 'none',
    repeat: -1,
  });

  gsap.ticker.add(() => {
    const cw = Math.round((outerTween.progress() * 360) % 360);
    const ccw = Math.round((innerTween.progress() * 360) % 360);
    cwReadout.textContent = `CW +${String(cw).padStart(3, '0')}°`;
    ccwReadout.textContent = `CCW -${String(ccw).padStart(3, '0')}°`;
  });
}
