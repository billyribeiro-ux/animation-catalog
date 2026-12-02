/**
 * Sticky Index Thumbnails: a sticky left-hand rail of numbered micro-thumbnails tracks the
 * active large media plate in document flow, scaling, sliding forward, and restoring full
 * color to the active thumbnail while neighboring frames recede proportionally.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.35; // seconds the thumbnail highlight lags behind scroll
const ACTIVE_SCALE = 1.15; // scale factor of the currently active thumbnail row
const ACTIVE_SHIFT_X = 12; // horizontal px nudge applied to the active thumbnail
const MIN_OPACITY = 0.42; // resting opacity of distant inactive thumbnails
// ---------------------------------------------------------------------------------------------

const thumbs = [...document.querySelectorAll('[data-thumb]')];
const counterEl = document.querySelector('[data-counter]');
const fillEl = document.querySelector('[data-fill]');

const count = thumbs.length;
const state = { index: 0 };

function render(pos) {
  const active = Math.max(0, Math.min(count - 1, Math.round(pos)));
  const norm = pos / (count - 1);

  counterEl.textContent = `${String(active + 1).padStart(2, '0')} / ${String(count).padStart(2, '0')}`;
  gsap.set(fillEl, { scaleX: norm });

  thumbs.forEach((thumb, i) => {
    const dist = Math.abs(i - pos);
    const focus = Math.max(0, 1 - dist);
    const scale = 0.94 + focus * (ACTIVE_SCALE - 0.94);
    const x = focus * ACTIVE_SHIFT_X;
    const opacity = MIN_OPACITY + focus * (1 - MIN_OPACITY);

    thumb.classList.toggle('is-active', i === active);
    gsap.set(thumb, { scale, x, opacity });
  });
}

// Render initial thumbnail focus synchronously
render(0);

const tl = gsap.timeline({
  defaults: { duration: 1 },
  scrollTrigger: {
    trigger: document.body,
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

tl.to(
  state,
  {
    index: count - 1,
    ease: 'none',
    duration: 1,
    onUpdate() {
      render(state.index);
    },
  },
  0,
);
