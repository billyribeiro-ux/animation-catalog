/**
 * Character quarter-turn rotate in: each letter starts rotated 90 degrees on its center-bottom
 * pivot, then swings upright in a staggered wave scrubbed by scroll.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(ScrollTrigger, SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.65; // seconds the rotation lags behind scroll
const START_ANGLE = 90; // initial quarter-turn angle in degrees
const START_SCALE = 0.8; // slight reduction while turned sideways so glyphs breathe cleanly
const START_OPACITY = 0.34; // resting visibility before each letter swings upright
const CHAR_WINDOW = 0.28; // share of scroll duration each character takes to rotate upright
const PIVOT = '50% 54%'; // character rotation origin
const EASE = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const headline = document.querySelector('[data-rotate]');
const degreeEl = document.querySelector('[data-degree]');
const needleEl = document.querySelector('[data-needle]');
const arcEl = document.querySelector('[data-arc]');
const fillEl = document.querySelector('[data-fill]');
const pctEl = document.querySelector('[data-pct]');
const noteEl = document.querySelector('[data-note]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const arcLength = arcEl.getTotalLength();
arcEl.setAttribute('stroke-dasharray', String(arcLength));

function updateDial(progress) {
  const angle = Math.round(START_ANGLE * (1 - progress));
  degreeEl.textContent = `${String(angle).padStart(2, '0')}°`;
  needleEl.setAttribute('transform', `rotate(${angle} 60 60)`);
  arcEl.setAttribute('stroke-dashoffset', String(arcLength * progress));
  pctEl.textContent = `${String(Math.round(progress * 100)).padStart(2, '0')}%`;
  gsap.set(fillEl, { scaleX: progress });
}

document.fonts.ready.then(() => {
  const split = SplitText.create(headline, {
    type: 'lines,words,chars',
    autoSplit: true,
    onSplit(self) {
      const chars = self.chars;

      if (reduced) {
        gsap.set(chars, { rotation: 0, scale: 1, opacity: 1 });
        updateDial(1);
        return null;
      }

      // Establish rotated starting state outside the scrubbed timeline so scroll 0 is crisp.
      gsap.set(chars, {
        rotation: START_ANGLE,
        scale: START_SCALE,
        opacity: START_OPACITY,
        transformOrigin: PIVOT,
      });
      gsap.set(noteEl, { opacity: 0.45 });
      updateDial(0);

      const tl = gsap.timeline({
        defaults: { duration: 1 },
        scrollTrigger: {
          trigger: '[data-track]',
          start: 'top top',
          end: 'bottom bottom',
          scrub: SCRUB,
          onUpdate(trigger) {
            updateDial(trigger.progress);
          },
        },
      });

      const span = Math.max(0.01, 0.94 - CHAR_WINDOW - 0.04);
      chars.forEach((char, index) => {
        const at =
          chars.length === 1
            ? 0.04
            : 0.04 + (index / (chars.length - 1)) * span;
        tl.to(
          char,
          {
            rotation: 0,
            scale: 1,
            opacity: 1,
            duration: CHAR_WINDOW,
            ease: EASE,
          },
          at
        );
      });

      tl.to(noteEl, { opacity: 1, duration: 0.3, ease: 'power1.out' }, 0.65);

      return tl;
    },
  });

  if (reduced) split.revert();
});
