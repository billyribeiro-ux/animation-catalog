/**
 * Vertical tategaki scroll. A Japanese poem is set in writing-mode: vertical-rl, so its
 * columns run top to bottom, right to left. Each column sits in its own clipped mask and
 * scroll scrubs the inner column downward into view one after another, ending with a red
 * seal stamping in beside the last column.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.9; // seconds the glide lags behind the scroll
const COL_STEP = 0.12; // timeline gap between successive columns
const COL_DUR = 0.16; // seconds one column takes to land
const SEAL_AT = 0.8; // scroll progress where the seal stamps in
const CAPTION_AT = 0.88; // scroll progress where the English caption arrives
// ---------------------------------------------------------------------------------------------

const cols = gsap.utils.toArray('[data-col]');

const tl = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

// Column 0 is the title at the far right; it starts already mid-glide so the first frame
// shows the technique. Each following column starts above its mask and glides down a beat
// later.
cols.forEach((col, i) => {
  tl.fromTo(
    col.firstElementChild,
    { yPercent: i === 0 ? -34 : -118 },
    { yPercent: 0, duration: i === 0 ? 0.18 : COL_DUR, ease: 'power3.out' },
    i === 0 ? 0 : 0.08 + (i - 1) * COL_STEP
  );
});

tl.fromTo(
  '[data-seal]',
  { autoAlpha: 0, scale: 1.7, rotation: -10 },
  { autoAlpha: 1, scale: 1, rotation: -2, duration: 0.07, ease: 'power4.out' },
  SEAL_AT
);

tl.fromTo(
  '[data-caption]',
  { autoAlpha: 0, y: 16 },
  { autoAlpha: 1, y: 0, duration: 0.08, ease: 'power2.out' },
  CAPTION_AT
);
