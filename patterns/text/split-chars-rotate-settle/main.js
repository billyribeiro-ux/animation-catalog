/**
 * Split Chars Rotate Settle: splits three ruled display lines into words and characters after
 * fonts load, tilts every character away from the baseline, and scrubs a staggered springy
 * rotation so each glyph overshoots slightly and settles upright onto its rule.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(ScrollTrigger, SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.75; // seconds the rotation wave lags behind scroll
const START_ROTATION = -32; // starting tilt angle in degrees
const START_Y = 24; // vertical offset in px before settling onto the baseline
const START_OPACITY = 0.45; // initial visibility so tilted letters read clearly
const SPRING_OVERSHOOT = 2.6; // back.out overshoot strength for the springy settle
const STAGGER_SPAN = 0.56; // fraction of the scroll timeline across which chars start rotating
const CHAR_DURATION = 0.44; // fraction of the timeline each character takes to settle
// ---------------------------------------------------------------------------------------------

const rows = [...document.querySelectorAll('[data-row]')];
const fill = document.querySelector('[data-fill]');
const readout = document.querySelector('[data-readout]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

document.fonts.ready.then(() => {
  const chars = [];
  rows.forEach((row) => {
    const split = SplitText.create(row, {
      type: 'words, chars',
      wordsClass: 'word',
      charsClass: 'char',
    });
    chars.push(...split.chars);
  });

  if (reduced) {
    readout.textContent = '0.0°';
    gsap.set(fill, { scaleX: 1 });
    return;
  }

  const total = Math.max(1, chars.length - 1);

  gsap.set(chars, {
    rotation: START_ROTATION,
    y: START_Y,
    opacity: START_OPACITY,
    transformOrigin: '50% 82%',
  });

  const timeline = gsap.timeline({
    defaults: { duration: 1 },
    scrollTrigger: {
      trigger: '[data-track]',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
      onUpdate(self) {
        const p = self.progress;
        const angle = START_ROTATION * (1 - p);
        readout.textContent = `${angle.toFixed(1)}°`;
        gsap.set(fill, { scaleX: p });
      },
    },
  });

  chars.forEach((char, index) => {
    const at = (index / total) * STAGGER_SPAN;
    timeline.to(
      char,
      {
        rotation: 0,
        y: 0,
        duration: CHAR_DURATION,
        ease: `back.out(${SPRING_OVERSHOOT})`,
      },
      at
    );
    timeline.to(
      char,
      {
        opacity: 1,
        duration: CHAR_DURATION * 0.55,
        ease: 'power2.out',
      },
      at
    );
  });

  window.addEventListener('resize', () => ScrollTrigger.refresh());
});
