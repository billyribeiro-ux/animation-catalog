/**
 * Magnetic spotlight. A soft radial sheen pools on the button surface and follows the
 * pointer with a lag (gsap.quickTo), fading in on entry and out on leave, so the surface
 * feels lit from wherever the cursor is.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FOLLOW = 0.55; // seconds the sheen lags behind the pointer
const FADE_IN = 0.3; // seconds to bloom on entry
const FADE_OUT = 0.5; // seconds to die away on leave
// ---------------------------------------------------------------------------------------------

const btn = document.querySelector('.btn-sheen');
const sheen = btn.querySelector('.btn-sheen__sheen');

// Park the light pool at the button's centre while it is off.
gsap.set(sheen, { xPercent: -50, yPercent: -50, x: btn.offsetWidth / 2, y: btn.offsetHeight / 2 });

const xTo = gsap.quickTo(sheen, 'x', { duration: FOLLOW, ease: 'power3' });
const yTo = gsap.quickTo(sheen, 'y', { duration: FOLLOW, ease: 'power3' });

const move = (event) => {
  const rect = btn.getBoundingClientRect();
  xTo(event.clientX - rect.left);
  yTo(event.clientY - rect.top);
};

btn.addEventListener('pointerenter', (event) => {
  move(event);
  gsap.to(sheen, { opacity: 1, duration: FADE_IN, overwrite: 'auto' });
});
btn.addEventListener('pointermove', move);
btn.addEventListener('pointerleave', () => {
  gsap.to(sheen, { opacity: 0, duration: FADE_OUT, overwrite: 'auto' });
});
