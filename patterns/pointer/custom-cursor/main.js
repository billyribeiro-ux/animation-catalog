/**
 * Custom cursor: a dot that stays close to the pointer and a ring that trails behind it on a
 * frame-rate independent lerp. Both invert whatever is under them (difference blend). The ring
 * swells over links and buttons, and over anything with a `data-cursor` label it grows into a
 * disc carrying that label on a solid chip.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DOT_LERP = 0.55; // per-frame catch-up of the dot at 60 fps; 1 glues it to the pointer
const RING_LERP = 0.14; // per-frame catch-up of the ring and chip; lower trails further behind
// ---------------------------------------------------------------------------------------------

const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const root = document.documentElement;
const dot = document.querySelector('.cursor-dot');
const ring = document.querySelector('.cursor-ring');
const chip = document.querySelector('.cursor-chip');
const chipText = chip.querySelector('[data-label]');
root.dataset.cursorState = 'idle';

if (finePointer) {
  root.classList.add('fine-cursor');

  const pointer = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
  const dotAt = { ...pointer };
  const ringAt = { ...pointer };
  let shown = false;

  // A per-frame amount turned into a per-this-frame amount, so the lag holds at any frame rate.
  const catchUp = (amount) => (reducedMotion ? 1 : 1 - Math.pow(1 - amount, gsap.ticker.deltaRatio(60)));

  gsap.ticker.add(() => {
    const kDot = catchUp(DOT_LERP);
    const kRing = catchUp(RING_LERP);
    dotAt.x += (pointer.x - dotAt.x) * kDot;
    dotAt.y += (pointer.y - dotAt.y) * kDot;
    ringAt.x += (pointer.x - ringAt.x) * kRing;
    ringAt.y += (pointer.y - ringAt.y) * kRing;
    gsap.set(dot, { x: dotAt.x, y: dotAt.y });
    // The chip rides with the ring, so lag and label arrive together.
    gsap.set([ring, chip], { x: ringAt.x, y: ringAt.y });
  });

  // What is under the pointer decides the follower's state and label.
  const stateUnder = (element) => {
    const labelled = element instanceof Element ? element.closest('[data-cursor]') : null;
    if (labelled) return { name: 'label', text: labelled.dataset.cursor || '' };
    const linked = element instanceof Element ? element.closest('a, button') : null;
    return linked ? { name: 'link', text: '' } : { name: 'idle', text: '' };
  };

  window.addEventListener(
    'pointermove',
    (event) => {
      if (event.pointerType !== 'mouse') return;
      pointer.x = event.clientX;
      pointer.y = event.clientY;
      if (!shown) {
        // First movement: appear under the pointer instead of sliding in from a corner.
        Object.assign(dotAt, pointer);
        Object.assign(ringAt, pointer);
        shown = true;
        root.dataset.cursorVisible = 'true';
      }
      const state = stateUnder(event.target);
      if (state.name !== root.dataset.cursorState) root.dataset.cursorState = state.name;
      if (state.text && chipText.textContent !== state.text) chipText.textContent = state.text;
    },
    { passive: true },
  );

  window.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'mouse') root.dataset.cursorPressed = 'true';
  });
  window.addEventListener('pointerup', () => {
    delete root.dataset.cursorPressed;
  });
  // No further move arrives once the pointer has left the window; hide until it returns.
  root.addEventListener('pointerleave', () => {
    shown = false;
    delete root.dataset.cursorVisible;
  });
}
