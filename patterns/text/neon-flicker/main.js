/**
 * Neon flicker: a sign strikes like a real neon tube. Unlit glass letters sit under a lit
 * copy whose letters catch one after another through a few hard brightness pulses, while the
 * tube frame and the light it throws on the wall flicker in with them. Click the sign to
 * strike it again.
 */
import gsap from 'gsap';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const DELAY = 0.3; // seconds of darkness before the sign strikes
const PULSE = 0.07; // seconds each brightness level is held before the next jump
const CATCH = [0.9, 0.08, 0.7, 0.05, 1, 0.35, 1]; // brightness of each pulse as a letter catches
const FRAME = [0.8, 0.1, 0.55, 0.12, 1]; // same, for the tube frame
const STAGGER = 0.13; // seconds between one letter and the next starting to catch
const SUB_DELAY = 1.2; // seconds before the smaller cyan sign strikes
const SUB_STAGGER = 0.045; // seconds between letters of the smaller sign
const STUTTER = 8; // seconds a lit tube waits before it stutters once more
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const signs = [...document.querySelectorAll('[data-sign]')];
const [main, sub] = signs;
const spill = document.querySelector('.spill');
const pulses = (levels) => levels.map((level) => ({ opacity: level, duration: PULSE, ease: 'steps(1)' }));
// A sign's overall brightness steps through its levels, holding each one before the next jump.
const steps = (levels, hold) => ({ keyframes: levels.map((level) => ({ '--on': level, duration: hold, ease: 'steps(1)' })) });

document.fonts.ready.then(() => {
  // Each sign is split once; the strike and the stutter both drive these same letter elements.
  const letters = signs.map((sign) => SplitText.create(sign.querySelector('.lit'), { type: 'chars' }).chars);
  const [mainLetters, subLetters] = letters;
  const tubes = letters.flat();
  signs.forEach((sign) => sign.classList.add('is-split'));

  if (reduced) {
    gsap.set([...signs, spill], { '--on': 1 });
    return;
  }

  // Everything dark until the strike begins, and again whenever the sign is struck afresh.
  const dark = () => {
    gsap.set([...signs, spill], { '--on': 0 });
    gsap.set(tubes, { opacity: 0 });
  };
  dark();

  const strike = gsap
    .timeline({ delay: DELAY, onRestart: dark })
    .to(main, steps(FRAME, PULSE), 0)
    .to(spill, steps(FRAME, PULSE * 1.6), 0)
    .to(mainLetters, { keyframes: pulses(CATCH), stagger: STAGGER }, 0.05)
    .to(sub, steps(FRAME, PULSE), SUB_DELAY)
    .to(subLetters, { keyframes: pulses(CATCH), stagger: SUB_STAGGER }, SUB_DELAY + 0.05);

  // Once lit, a tube stutters now and then so the sign never looks like a sticker.
  tubes.forEach((tube, index) => {
    gsap.to(tube, {
      keyframes: [0.45, 1, 0.7, 1].map((level) => ({ opacity: level, duration: 0.045, ease: 'steps(1)' })),
      delay: DELAY + SUB_DELAY + 2.4 + index * 0.6,
      repeat: -1,
      repeatDelay: STUTTER,
    });
  });

  main.addEventListener('click', () => strike.restart());
});
