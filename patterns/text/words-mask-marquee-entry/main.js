/**
 * Words enter horizontally through their own clipped masks, all travelling the same
 * direction like a marquee, settle into the line, then carry on out the far side and
 * loop. SplitText wraps every word in an overflow-clipped mask, so each word is only
 * visible inside its own slot while it travels.
 */
import gsap from 'gsap';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const ENTER_DURATION = 1.25; // seconds one word takes to settle into the line
const WORD_STAGGER = 0.13; // seconds between the words of a line
const LINE_STAGGER = 0.45; // seconds between lines
const HOLD = 1.9; // seconds the full line-up holds before exiting
const EXIT_DURATION = 0.95; // seconds one word takes to leave
const EXIT_STAGGER = 0.12; // seconds between word exits
const LOOP_PAD = 0.45; // seconds of quiet before the run restarts
const FROM = 135; // enter from this many percent of the word's own width
const TO = -150; // exit toward this many percent
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const lines = [...document.querySelectorAll('[data-line]')];

document.fonts.ready.then(() => {
  const splits = lines.map((el) => SplitText.create(el, { type: 'words', mask: 'words' }));
  if (reduced) return;

  const master = gsap.timeline({ repeat: -1, repeatDelay: LOOP_PAD });
  let settleEnd = 0;
  splits.forEach((split, i) => {
    const at = i * LINE_STAGGER;
    master.fromTo(
      split.words,
      { xPercent: FROM },
      { xPercent: 0, duration: ENTER_DURATION, ease: 'power4.out', stagger: WORD_STAGGER },
      at
    );
    settleEnd = Math.max(settleEnd, at + WORD_STAGGER * (split.words.length - 1) + ENTER_DURATION);
  });
  splits.forEach((split, i) => {
    master.to(
      split.words,
      { xPercent: TO, duration: EXIT_DURATION, ease: 'power3.in', stagger: EXIT_STAGGER },
      settleEnd + HOLD + i * EXIT_STAGGER
    );
  });
});
