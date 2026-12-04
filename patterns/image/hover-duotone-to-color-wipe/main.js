/**
 * Duotone-to-colour wipe: the photograph sits under a teal duotone grade — a duplicate
 * image pushed through a grayscale / sepia / hue-rotate filter chain. On hover the grade
 * sheet slides off diagonally (its clip-path polygon sweeps to the right, its leading edge
 * slanted) and exposes the natural print beneath; on leave it sweeps back on.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const WIPE = 2.1; // seconds to sweep the grade off
const RETURN = 1.3; // seconds to sweep it back on
const COVER = 'polygon(-60% 0%, 160% 0%, 160% 100%, -60% 100%)'; // fully covering sheet
const OFF = 'polygon(82% 0%, 300% 0%, 300% 100%, 22% 100%)'; // swept right, diagonal edge
// ---------------------------------------------------------------------------------------------

const photo = document.querySelector('[data-photo]');
const grade = document.querySelector('[data-grade]');

gsap.set(grade, { clipPath: COVER });

let tween = null;
photo.addEventListener('pointerenter', () => {
  tween?.kill();
  tween = gsap.to(grade, { clipPath: OFF, duration: WIPE, ease: 'power2.inOut' });
});
photo.addEventListener('pointerleave', () => {
  tween?.kill();
  tween = gsap.to(grade, { clipPath: COVER, duration: RETURN, ease: 'power2.in' });
});
