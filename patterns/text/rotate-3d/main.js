/**
 * Rotate 3D: a pinned headline turns in perspective as the reader scrolls. It arrives tilted
 * back and away to one side, faces the reader at the midpoint and tips forward as it leaves.
 * Every line pivots around the centre of the whole block, so the headline reads as one
 * object with a slight flex between its lines.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const TILT_START = { x: 64, y: -16 }; // rotation in degrees when the section first fills the view
const TILT_MID = { x: 0, y: 0 }; // rotation halfway through the pinned scroll: facing the reader
const TILT_END = { x: -36, y: 18 }; // rotation when the pin releases
const DEPTH = { start: -160, mid: 0, end: -80 }; // travel along the view axis in px
const FLEX = 0.14; // share by which each line up the block rotates more than the one below it
const PERSPECTIVE = 1100; // focal length in px; shorter is more dramatic
const TINT = { away: '#cdc7db', facing: '#f4f1ea' }; // headline colour when turned away / face on
const TINT_ACCENT = { away: '#e4623a', facing: '#ff6a3d' };
const SCRUB = 1.2; // seconds the rotation lags behind the scroll
const PIN_LENGTH = '220%'; // scroll distance spent turning the headline
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('[data-hero]');
const headline = document.querySelector('[data-headline]');
const accent = headline.querySelector('em');
const lines = [...headline.querySelectorAll('.line')];
const hint = document.querySelector('[data-hint]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Lines are centred and share a height, so the block's centre lies at 150%, 50% and -50% of
// each line's own box (for three lines). Pin each line's pivot there once.
lines.forEach((line, index) => {
  gsap.set(line, {
    transformPerspective: PERSPECTIVE,
    transformOrigin: `50% ${((lines.length - 1) / 2 + 0.5) * 100 - index * 100}%`,
  });
});

// The animated part of a line's transform: lines higher up the block turn a little further.
const pose = (tilt, depth, index) => {
  const flex = 1 + FLEX * ((lines.length - 1) / 2 - index);
  return { rotationX: tilt.x * flex, rotationY: tilt.y * flex, z: depth };
};

document.fonts.ready.then(() => {
  if (reduced) {
    lines.forEach((line, index) => gsap.set(line, pose(TILT_MID, 0, index)));
    return;
  }

  const turn = gsap.timeline({
    defaults: { ease: 'power1.inOut', duration: 0.5 },
    scrollTrigger: {
      trigger: hero,
      start: 'top top',
      end: `+=${PIN_LENGTH}`,
      scrub: SCRUB,
      pin: true,
    },
  });

  lines.forEach((line, index) => {
    turn
      .from(line, pose(TILT_START, DEPTH.start, index), 0)
      .fromTo(
        line,
        pose(TILT_MID, DEPTH.mid, index),
        { ...pose(TILT_END, DEPTH.end, index), immediateRender: false },
        0.5,
      );
  });

  turn
    .from(headline, { color: TINT.away }, 0)
    .from(accent, { color: TINT_ACCENT.away }, 0)
    .fromTo(headline, { color: TINT.facing }, { color: TINT.away, immediateRender: false }, 0.5)
    .fromTo(accent, { color: TINT_ACCENT.facing }, { color: TINT_ACCENT.away, immediateRender: false }, 0.5)
    .to(hint, { autoAlpha: 0, duration: 0.18, ease: 'power1.out' }, 0);
});
