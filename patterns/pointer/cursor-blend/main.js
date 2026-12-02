/**
 * Difference cursor: a white disc trails the pointer with mix-blend-mode: difference, so it
 * reads as ink over light surfaces, paper over dark ones and an inverted hue over colour. It
 * swells over [data-cursor="link"], opens into a wide lens that breathes over
 * [data-cursor="title"], and vanishes over [data-cursor="hide"]. The native cursor stays.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const LAG = 0.3; // seconds the disc takes to catch up with the pointer
const FOLLOW_EASE = 'power3.out';
const LINK_SCALE = 3.2; // disc scale over a link
const TITLE_SCALE = 11; // disc scale over the headline
const GROW_DURATION = 0.8; // seconds to open into the lens
const GROW_EASE = 'expo.out';
const LINK_EASE = 'back.out(1.8)'; // a springier swell over links
const BREATH = 1.07; // peak size of the resting lens, relative to its base
const BREATH_PERIOD = 2.4; // seconds for one inhale and exhale
// ---------------------------------------------------------------------------------------------

const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

if (finePointer && !reducedMotion) {
  const cursor = document.querySelector('.cursor');
  const xTo = gsap.quickTo(cursor, 'x', { duration: LAG, ease: FOLLOW_EASE });
  const yTo = gsap.quickTo(cursor, 'y', { duration: LAG, ease: FOLLOW_EASE });

  let shown = false;
  let state = '';
  let breath = null;

  const apply = (next) => {
    breath?.kill();
    breath = null;
    if (next === 'title') {
      gsap.to(cursor, { scale: TITLE_SCALE, duration: GROW_DURATION, ease: GROW_EASE, overwrite: 'auto' });
      // The open lens keeps breathing, so a resting pointer never freezes it.
      breath = gsap.to(cursor, {
        scale: TITLE_SCALE * BREATH,
        duration: BREATH_PERIOD / 2,
        ease: 'sine.inOut',
        yoyo: true,
        repeat: -1,
        delay: GROW_DURATION,
      });
      return;
    }
    const scale = next === 'link' ? LINK_SCALE : next === 'hide' ? 0 : 1;
    gsap.to(cursor, {
      scale,
      duration: next === 'hide' ? 0.25 : next === 'link' ? 0.6 : GROW_DURATION,
      ease: next === 'link' ? LINK_EASE : 'power3.out',
      overwrite: 'auto',
    });
  };

  window.addEventListener(
    'pointermove',
    (event) => {
      if (event.pointerType !== 'mouse') return;
      if (!shown) {
        // Appear under the pointer rather than sliding in from a corner.
        shown = true;
        gsap.set(cursor, { x: event.clientX, y: event.clientY });
        gsap.to(cursor, { autoAlpha: 1, duration: 0.25, overwrite: 'auto' });
      }
      xTo(event.clientX);
      yTo(event.clientY);
      const next = event.target instanceof Element ? (event.target.closest('[data-cursor]')?.dataset.cursor ?? '') : '';
      if (next === state) return;
      state = next;
      apply(state);
    },
    { passive: true },
  );

  // Leaving the window sends no move; hide until the pointer comes back.
  document.documentElement.addEventListener('pointerleave', () => {
    shown = false;
    breath?.kill();
    gsap.to(cursor, { autoAlpha: 0, duration: 0.2, overwrite: 'auto' });
  });
}
