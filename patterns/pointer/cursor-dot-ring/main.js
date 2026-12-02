/**
 * Dot and ring cursor: a dot that sticks to the pointer and a thin ring that trails behind
 * with a lag. Over [data-cursor="link"] the ring swells into a reticle with a slow orbiting
 * arc and the dot shrinks; over [data-cursor="hide"] both melt away. The native cursor stays
 * visible: the pair is decoration, not a replacement.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const RING_LAG = 0.45; // seconds the ring takes to catch up with the pointer
const DOT_LAG = 0.1; // seconds the dot takes to catch up
const FOLLOW_EASE = 'power3.out';
const LINK_SCALE = 1.9; // ring scale while over a link
const LINK_DOT_SCALE = 0.5; // dot scale while over a link
const STATE_DURATION = 0.6; // seconds the ring takes to change size
const STATE_EASE = 'back.out(1.6)'; // a small overshoot as it swells
const PRESS_SCALE = 0.78; // ring scale multiplier while the button is held
const ORBIT_PERIOD = 2.6; // seconds for the arc to travel once around the ring
// ---------------------------------------------------------------------------------------------

const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

if (finePointer && !reducedMotion) {
  const ring = document.querySelector('.cursor-ring');
  const dot = document.querySelector('.cursor-dot');
  document.documentElement.style.setProperty('--orbit', `${ORBIT_PERIOD}s`);

  gsap.set([ring, dot], { xPercent: 0, yPercent: 0 });
  const ringX = gsap.quickTo(ring, 'x', { duration: RING_LAG, ease: FOLLOW_EASE });
  const ringY = gsap.quickTo(ring, 'y', { duration: RING_LAG, ease: FOLLOW_EASE });
  const dotX = gsap.quickTo(dot, 'x', { duration: DOT_LAG, ease: FOLLOW_EASE });
  const dotY = gsap.quickTo(dot, 'y', { duration: DOT_LAG, ease: FOLLOW_EASE });

  let shown = false;
  let state = '';
  let pressed = false;

  // Resting size of each part in a state; the press squash multiplies it.
  const ringScale = () => (state === 'link' ? LINK_SCALE : state === 'hide' ? 0 : 1) * (pressed ? PRESS_SCALE : 1);
  const dotScale = () => (state === 'link' ? LINK_DOT_SCALE : state === 'hide' ? 0 : 1) * (pressed ? PRESS_SCALE : 1);

  const restyle = () => {
    gsap.to(ring, { scale: ringScale(), duration: STATE_DURATION, ease: STATE_EASE, overwrite: 'auto' });
    gsap.to(dot, { scale: dotScale(), duration: STATE_DURATION * 0.7, ease: FOLLOW_EASE, overwrite: 'auto' });
  };

  window.addEventListener(
    'pointermove',
    (event) => {
      if (event.pointerType !== 'mouse') return;
      // Appear under the pointer rather than sliding in from a corner.
      if (!shown) {
        shown = true;
        gsap.set([ring, dot], { x: event.clientX, y: event.clientY });
        gsap.to([ring, dot], { autoAlpha: 1, duration: 0.25 });
      }
      ringX(event.clientX);
      ringY(event.clientY);
      dotX(event.clientX);
      dotY(event.clientY);

      const next = event.target instanceof Element ? (event.target.closest('[data-cursor]')?.dataset.cursor ?? '') : '';
      if (next === state) return;
      state = next;
      ring.dataset.state = state;
      restyle();
    },
    { passive: true },
  );

  window.addEventListener('pointerdown', () => {
    pressed = true;
    restyle();
  });
  window.addEventListener('pointerup', () => {
    pressed = false;
    restyle();
  });
  // Leaving the window sends no move; hide until the pointer comes back.
  document.documentElement.addEventListener('pointerleave', () => {
    shown = false;
    gsap.to([ring, dot], { autoAlpha: 0, duration: 0.2, overwrite: 'auto' });
  });
}
