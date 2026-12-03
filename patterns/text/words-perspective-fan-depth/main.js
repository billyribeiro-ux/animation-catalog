/**
 * Perspective fan: a line of words fans out into perspective depth as the page scrolls.
 * Each word recedes along z at its own rate, drifts off-axis and turns, while the whole
 * row tilts toward the floor like a corridor. One scrubbed timeline maps scroll progress
 * to the fan; CSS perspective on the stage does the projection.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.1; // seconds the fan lags behind the scroll
const DEPTH_STEP = 150; // px of z distance between neighbouring words
const SPREAD = 46; // px of sideways drift per step from the centre
const TILT = 16; // degrees the whole row tilts toward the floor
const TURN = 7; // degrees each word turns per step from the centre
const MIN_ALPHA = 0.4; // opacity of the deepest word
// ---------------------------------------------------------------------------------------------

const row = document.querySelector('[data-row]');
const words = [...row.children];
const readout = document.querySelector('[data-depth]');
const endcard = document.querySelector('.endcard');
const mid = (words.length - 1) / 2;

const timeline = gsap.timeline({
  defaults: { ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      readout.textContent = String(Math.round(self.progress * 320)).padStart(3, '0') + ' m';
    },
  },
});

timeline.to(row, { rotationX: TILT, duration: 1 }, 0);
words.forEach((word, i) => {
  const step = i - mid;
  timeline.to(
    word,
    {
      z: -(i + 1) * DEPTH_STEP,
      x: step * SPREAD,
      rotationY: -step * TURN,
      opacity: gsap.utils.interpolate(1, MIN_ALPHA, (i + 1) / words.length),
      duration: 1,
    },
    0.08
  );
});
timeline.fromTo(
  endcard,
  { autoAlpha: 0, y: 24 },
  { autoAlpha: 1, y: 0, duration: 0.18, ease: 'power2.out' },
  0.74
);
