/**
 * Staggered scale pop words: words in a centered headline pop cleanly from 0.75x to 1x with
 * crisp spring overshoot and opacity lock.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const START_SCALE = 0.75; // initial scale before each word pops
const POP_DURATION = 0.55; // seconds for one word's spring pop
const STAGGER = 0.22; // seconds between successive words
const HOLD_DURATION = 1.4; // seconds the complete headline holds before replaying
const EASE = 'back.out(2.1)'; // crisp spring overshoot
// ---------------------------------------------------------------------------------------------

const words = [...document.querySelectorAll('.word')];

function play() {
  gsap.set(words, { scale: START_SCALE, opacity: 0, y: 12 });

  const tl = gsap.timeline({
    onComplete: () => {
      gsap.delayedCall(HOLD_DURATION, play);
    },
  });

  words.forEach((word, i) => {
    tl.to(
      word,
      {
        scale: 1,
        opacity: 1,
        y: 0,
        duration: POP_DURATION,
        ease: EASE,
      },
      i * STAGGER
    );
  });
}

play();
