/**
 * Scramble-and-settle reveal. The transmission lines start empty and fill through cycling
 * random glyphs that settle into their final characters left to right (ScrambleTextPlugin
 * reveals the head of the string while the tail keeps churning). Once the headline is locked,
 * a repeating cycle keeps rescrambling the key ledger one row at a time, so the board never
 * goes still.
 */
import gsap from 'gsap';
import { ScrambleTextPlugin } from 'gsap/ScrambleTextPlugin';

gsap.registerPlugin(ScrambleTextPlugin);

// --- Tunables ---------------------------------------------------------------------------------
const GLYPHS = '!<>-_\\/[]{}—=+*^?#01'; // pool the unsettled characters are drawn from
const SCRAMBLE_TIME = 2.4; // seconds one transmission line takes to settle
const LINE_GAP = 0.9; // seconds between the starts of successive lines
const CYCLE = 1.5; // seconds between two ledger keys rescrambling
const KEY_TIME = 0.85; // seconds one ledger key takes to settle
// ---------------------------------------------------------------------------------------------

const lines = [...document.querySelectorAll('[data-scramble]')];
const keyEls = [...document.querySelectorAll('[data-key]')];
const KEY_NAMES = keyEls.map((el) => el.textContent.trim());
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

if (reduced) {
  lines.forEach((el) => {
    el.textContent = el.dataset.final;
  });
} else {
  const build = gsap.timeline({ delay: 0.15 });
  lines.forEach((el, index) => {
    build.to(
      el,
      {
        scrambleText: { text: el.dataset.final, chars: GLYPHS, speed: 1.2 },
        duration: SCRAMBLE_TIME,
        ease: 'none',
      },
      index * LINE_GAP
    );
  });

  // The ledger rotates its keys forever: each pass moves every row one key down the list.
  const rotate = gsap.timeline({ repeat: -1, delay: 0.15 + (lines.length - 1) * LINE_GAP + SCRAMBLE_TIME + 0.3 });
  keyEls.forEach((keyEl, index) => {
    rotate.to(
      keyEl,
      {
        scrambleText: { text: KEY_NAMES[(index + 1) % KEY_NAMES.length], chars: GLYPHS, speed: 1.8 },
        duration: KEY_TIME,
        ease: 'none',
      },
      index * CYCLE
    );
  });
}
