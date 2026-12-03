/**
 * Split Chars Blur Sharpen: splits a display headline into words and characters after fonts
 * load, initializes every character in heavy optical blur, and scrubs a staggered focal wave
 * across the characters from soft defocus to sharp resolution.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(ScrollTrigger, SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.85; // seconds the focal wave lags behind scroll
const START_BLUR = 20; // initial Gaussian blur radius in pixels
const START_OPACITY = 0.28; // initial visibility so blurred forms read as soft halos
const START_SCALE = 1.09; // slight optical bloom scale while defocused
const STAGGER_SPAN = 0.62; // share of scroll timeline over which character entrances begin
const CHAR_DURATION = 0.38; // share of scroll timeline each character takes to sharpen
const EASE = 'power2.out';
// ---------------------------------------------------------------------------------------------

const headline = document.querySelector('[data-headline]');
const lede = document.querySelector('[data-lede]');
const fill = document.querySelector('[data-fill]');
const readout = document.querySelector('[data-readout]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

document.fonts.ready.then(() => {
  const split = SplitText.create(headline, {
    type: 'words, chars',
    wordsClass: 'word',
    charsClass: 'char',
  });

  if (reduced) {
    readout.textContent = 'BLUR 0.0PX · 100%';
    gsap.set(fill, { scaleX: 1 });
    return;
  }

  const chars = split.chars;
  const total = Math.max(1, chars.length - 1);

  gsap.set(chars, {
    filter: `blur(${START_BLUR}px)`,
    opacity: START_OPACITY,
    scale: START_SCALE,
  });
  gsap.set(lede, {
    filter: 'blur(9px)',
    opacity: 0.32,
    y: 12,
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
        const avgBlur = Math.max(0, START_BLUR * (1 - p));
        readout.textContent = `BLUR ${avgBlur.toFixed(1)}PX · ${String(Math.round(p * 100)).padStart(3, '0')}%`;
        gsap.set(fill, { scaleX: p });
      },
    },
  });

  chars.forEach((char, index) => {
    const at = (index / total) * STAGGER_SPAN;
    timeline.to(
      char,
      {
        filter: 'blur(0px)',
        opacity: 1,
        scale: 1,
        duration: CHAR_DURATION,
        ease: EASE,
      },
      at
    );
  });

  timeline.to(
    lede,
    {
      filter: 'blur(0px)',
      opacity: 1,
      y: 0,
      duration: 0.42,
      ease: EASE,
    },
    0.58
  );

  window.addEventListener('resize', () => ScrollTrigger.refresh());
});
