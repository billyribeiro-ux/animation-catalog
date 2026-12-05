/**
 * Jelly squash. A click drives one timeline: the framed print squashes wide and short with
 * a volume-preserving bulge, then an elastic release wobbles it back through overshoot
 * until it settles sharp. The timeline is kept and restarted, so repeated clicks always
 * run the full wobble instead of stacking tweens.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SQUASH_IN = 0.42; // seconds to reach the deepest squash
const SQUASH_X = 1.26; // width bulge at the deepest point
const SQUASH_Y = 0.62; // height squash at the deepest point
const DIP = 9; // px the frame drops while squashed
const RELEASE = 1.75; // seconds of elastic wobble back to sharp
const EASE = 'elastic.out(1.12, 0.24)';
// ---------------------------------------------------------------------------------------------

const frame = document.querySelector('[data-frame]');
const drop = document.querySelector('[data-drop]');

gsap.set(frame, { transformOrigin: '50% 88%' });
gsap.set(drop, { scaleX: 1, opacity: 0.4 });

const wobble = gsap.timeline({ paused: true });
wobble
  .fromTo(
    frame,
    { scaleX: 1, scaleY: 1, y: 0 },
    { scaleX: SQUASH_X, scaleY: SQUASH_Y, y: DIP, duration: SQUASH_IN, ease: 'power3.out' },
    0
  )
  .to(frame, { scaleX: 1, scaleY: 1, y: 0, duration: RELEASE, ease: EASE }, SQUASH_IN)
  .fromTo(drop, { scaleX: 1, opacity: 0.4 }, { scaleX: 1.3, opacity: 0.62, duration: SQUASH_IN, ease: 'power2.out' }, 0)
  .to(drop, { scaleX: 1, opacity: 0.4, duration: RELEASE, ease: EASE }, SQUASH_IN);

frame.addEventListener('click', () => wobble.restart());
