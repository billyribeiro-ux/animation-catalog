/**
 * Label cursor: a small dot follows the pointer. Over anything with data-cursor-text the dot
 * gives way to a pill carrying that text, which scrolls quietly for as long as the pointer
 * rests there. Moving between labelled items swaps the text in place. The native cursor stays
 * visible; the pill only restates what the link already says.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DOT_LAG = 0.12; // seconds the dot takes to catch up with the pointer
const LABEL_LAG = 0.35; // seconds the pill takes to catch up
const FOLLOW_EASE = 'power3.out';
const OPEN_DURATION = 0.6; // seconds for the dot to open into the pill
const OPEN_EASE = 'back.out(1.7)'; // a soft pop as it opens
const CLOSE_DURATION = 0.25; // seconds for the pill to close back into the dot
const SCROLL_SPEED = 46; // px per second the label text travels
const SEPARATOR = '\u00a0\u00b7\u00a0'; // joins repeated copies of the label
// ---------------------------------------------------------------------------------------------

const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

if (finePointer && !reducedMotion) {
  const dot = document.querySelector('.cursor-dot');
  const pill = document.querySelector('.cursor-label');
  const track = pill.querySelector('.cursor-label__track');

  gsap.set(dot, { autoAlpha: 0 });
  gsap.set(pill, { autoAlpha: 0, scale: 0.4 });
  const dotX = gsap.quickTo(dot, 'x', { duration: DOT_LAG, ease: FOLLOW_EASE });
  const dotY = gsap.quickTo(dot, 'y', { duration: DOT_LAG, ease: FOLLOW_EASE });
  const pillX = gsap.quickTo(pill, 'x', { duration: LABEL_LAG, ease: FOLLOW_EASE });
  const pillY = gsap.quickTo(pill, 'y', { duration: LABEL_LAG, ease: FOLLOW_EASE });

  let shown = false;
  let text = '';
  let scroll = null;

  /** Puts `next` in the pill and starts it scrolling; an empty string stops the scroll. */
  const setLabel = (next) => {
    scroll?.kill();
    scroll = null;
    text = next;
    if (!next) return;
    // Two copies side by side: moving left by one copy's width loops without a seam.
    const copy = () => {
      const span = document.createElement('span');
      span.textContent = next + SEPARATOR;
      return span;
    };
    track.replaceChildren(copy(), copy());
    const width = track.firstElementChild.getBoundingClientRect().width;
    if (width > 0) {
      scroll = gsap.fromTo(track, { x: 0 }, { x: -width, duration: width / SCROLL_SPEED, ease: 'none', repeat: -1 });
    }
  };

  window.addEventListener(
    'pointermove',
    (event) => {
      if (event.pointerType !== 'mouse') return;
      // Appear under the pointer rather than sliding in from a corner.
      if (!shown) {
        shown = true;
        gsap.set([dot, pill], { x: event.clientX, y: event.clientY });
        gsap.to(dot, { autoAlpha: 1, duration: 0.2 });
      }
      dotX(event.clientX);
      dotY(event.clientY);
      pillX(event.clientX);
      pillY(event.clientY);

      const labelled = event.target instanceof Element ? event.target.closest('[data-cursor-text]') : null;
      const next = labelled?.dataset.cursorText || '';
      if (next === text) return;
      setLabel(next);
      if (next) {
        gsap.to(dot, { scale: 0, duration: CLOSE_DURATION, ease: 'power2.in', overwrite: 'auto' });
        gsap.to(pill, { scale: 1, autoAlpha: 1, duration: OPEN_DURATION, ease: OPEN_EASE, overwrite: 'auto' });
      } else {
        gsap.to(pill, { scale: 0.4, autoAlpha: 0, duration: CLOSE_DURATION, ease: 'power2.in', overwrite: 'auto' });
        gsap.to(dot, { scale: 1, autoAlpha: 1, duration: 0.5, ease: 'back.out(2)', overwrite: 'auto' });
      }
    },
    { passive: true },
  );

  // Leaving the window sends no move; hide until the pointer comes back.
  document.documentElement.addEventListener('pointerleave', () => {
    shown = false;
    setLabel('');
    gsap.to([dot, pill], { autoAlpha: 0, duration: 0.2, overwrite: 'auto' });
  });
}
