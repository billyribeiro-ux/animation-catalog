/**
 * Scrubbed title italic slant.
 *
 * Continuously leans headline lines from upright roman (0 deg) into a sharp italic slant via
 * scroll-scrubbed skewX transforms, paired with a subtle forward horizontal slip and an SVG
 * angle gauge so the posture change reads cleanly against the background vertical guides.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.65; // seconds the slant lags behind scroll
const MAX_SLANT = -18; // target skewX angle in degrees (negative leans forward like italic)
const LINE_SHIFT = 26; // subtle forward x-shift in px per line rank at full slant
const LINE_STAGGER = 0.08; // scroll-progress offset between successive lines
// ---------------------------------------------------------------------------------------------

const lines = [...document.querySelectorAll('[data-slant-line]')];
const needle = document.querySelector('[data-needle]');
const angleEl = document.querySelector('[data-angle]');
const postureEl = document.querySelector('[data-posture]');
const rangeEl = document.querySelector('[data-range]');

// Set starting states outside the timeline so frame 0 is strictly upright roman.
gsap.set(lines, { skewX: 0, x: 0 });
gsap.set(needle, { svgOrigin: '75 86', rotation: 0 });

const readoutState = { angle: 0 };

function updateGauge(angle) {
  const display = Math.abs(angle) < 0.05 ? '0.0' : angle.toFixed(1);
  angleEl.textContent = `${display}°`;
  rangeEl.textContent = `SLANT ${display}° / ${MAX_SLANT.toFixed(1)}°`;
  if (Math.abs(angle) < 3) {
    postureEl.textContent = 'Upright Roman';
  } else if (Math.abs(angle) < 12) {
    postureEl.textContent = 'Kinetic Oblique';
  } else {
    postureEl.textContent = 'Full Italic Lean';
  }
}

updateGauge(0);

const tl = gsap.timeline({
  defaults: { ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

// Drive every line and the protractor needle across the unified 0–1 scroll timeline.
lines.forEach((line, index) => {
  const start = index * LINE_STAGGER;
  const dur = 1 - start;
  tl.to(
    line,
    {
      skewX: MAX_SLANT,
      x: (index + 1) * LINE_SHIFT,
      duration: dur,
      ease: 'power1.inOut',
    },
    start
  );
});

tl.to(
  needle,
  {
    rotation: -MAX_SLANT * 1.4, // visual needle tilts rightward to match forward lean
    duration: 1,
    ease: 'none',
  },
  0
);

tl.to(
  readoutState,
  {
    angle: MAX_SLANT,
    duration: 1,
    ease: 'none',
    onUpdate() {
      updateGauge(readoutState.angle);
    },
  },
  0
);
