/**
 * Smoke rise: SplitText breaks the headline into characters that rise, drift laterally,
 * rotate, blur, and fade out in a staggered plume as the visitor scrolls.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(ScrollTrigger, SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const RISE_MIN = 110; // minimum upward drift in px
const RISE_MAX = 230; // maximum upward drift in px
const DRIFT_X = 65; // max horizontal sway in px
const MAX_BLUR = 18; // peak blur in px as a letter dissipates
const SCRUB = 0.8; // seconds the smoke lags behind scroll
// ---------------------------------------------------------------------------------------------

const headline = document.querySelector('[data-smoke]');
const readout = document.querySelector('[data-readout]');

// Deterministic pseudo-random so each character has a consistent plume trajectory.
let seed = 42;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

document.fonts.ready.then(() => {
  const split = SplitText.create(headline, { type: 'chars,words', charsClass: 'char' });
  const chars = split.chars;

  const tl = gsap.timeline({
    defaults: { duration: 1 },
    scrollTrigger: {
      trigger: '[data-track]',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
      onUpdate(self) {
        const density = Math.max(0, Math.round((1 - self.progress) * 100));
        readout.textContent = `DENSITY ${String(density).padStart(3, '0')}%`;
      },
    },
  });

  chars.forEach((char, index) => {
    const start = (index / Math.max(1, chars.length - 1)) * 0.42;
    const dur = 0.58;
    const rise = -(RISE_MIN + rand() * (RISE_MAX - RISE_MIN));
    const sway = (rand() - 0.5) * 2 * DRIFT_X;
    const rot = (rand() - 0.5) * 34;

    tl.to(
      char,
      {
        y: rise,
        x: sway,
        rotation: rot,
        scale: 1.35 + rand() * 0.45,
        opacity: 0.08,
        filter: `blur(${MAX_BLUR}px)`,
        duration: dur,
        ease: 'power1.in',
      },
      start
    );
  });
});
