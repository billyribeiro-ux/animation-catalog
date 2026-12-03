/**
 * Split-character perspective flip: two registered display headlines are split into characters
 * and swapped in a staggered left-to-right 90-degree wave around the horizontal axis.
 */
import gsap from 'gsap';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const FLIP_DURATION = 0.68; // seconds for a single character to rotate 90 degrees
const CHAR_STAGGER = 0.042; // seconds between consecutive characters in the wave
const HOLD = 0.45; // seconds each full headline rests between waves
const DEPTH = -36; // z-axis pivot offset in px for stronger 3D foreshortening
const EASE_OUT = 'power3.in';
const EASE_IN = 'power3.out';
// ---------------------------------------------------------------------------------------------

const faceA = document.querySelector('[data-face="a"]');
const faceB = document.querySelector('[data-face="b"]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

document.fonts.ready.then(() => {
  const splitA = SplitText.create(faceA, { type: 'words,chars', charsClass: 'char' });
  const splitB = SplitText.create(faceB, { type: 'words,chars', charsClass: 'char' });

  const origin = `50% 50% ${DEPTH}px`;
  gsap.set(splitA.chars, { rotationX: 0, autoAlpha: 1, transformOrigin: origin });
  gsap.set(splitB.chars, { rotationX: -90, autoAlpha: 0, transformOrigin: origin });

  if (reduced) return;

  const waveSpanA = FLIP_DURATION + Math.max(splitA.chars.length, splitB.chars.length) * CHAR_STAGGER;
  const swap1Start = 0.15;
  const swap2Start = swap1Start + waveSpanA + HOLD;
  const cycleEnd = swap2Start + waveSpanA + HOLD;

  const tl = gsap.timeline({ repeat: -1 });

  // Wave 1: face A tips up to 90deg while face B unfolds from -90deg to 0deg.
  tl.fromTo(
    splitA.chars,
    { rotationX: 0, autoAlpha: 1 },
    {
      rotationX: 90,
      autoAlpha: 0,
      duration: FLIP_DURATION * 0.62,
      stagger: CHAR_STAGGER,
      ease: EASE_OUT,
      immediateRender: false,
    },
    swap1Start
  );
  tl.fromTo(
    splitB.chars,
    { rotationX: -90, autoAlpha: 0 },
    {
      rotationX: 0,
      autoAlpha: 1,
      duration: FLIP_DURATION,
      stagger: CHAR_STAGGER,
      ease: EASE_IN,
      immediateRender: false,
    },
    swap1Start + FLIP_DURATION * 0.24
  );

  // Wave 2: face B tips up to 90deg while face A unfolds back into place.
  tl.fromTo(
    splitB.chars,
    { rotationX: 0, autoAlpha: 1 },
    {
      rotationX: 90,
      autoAlpha: 0,
      duration: FLIP_DURATION * 0.62,
      stagger: CHAR_STAGGER,
      ease: EASE_OUT,
      immediateRender: false,
    },
    swap2Start
  );
  tl.fromTo(
    splitA.chars,
    { rotationX: -90, autoAlpha: 0 },
    {
      rotationX: 0,
      autoAlpha: 1,
      duration: FLIP_DURATION,
      stagger: CHAR_STAGGER,
      ease: EASE_IN,
      immediateRender: false,
    },
    swap2Start + FLIP_DURATION * 0.24
  );

  // Hold the cycle length cleanly before repeating.
  tl.set(faceA, { opacity: 1 }, cycleEnd);
});
