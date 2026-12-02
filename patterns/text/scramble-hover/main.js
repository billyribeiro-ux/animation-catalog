/**
 * Scramble hover: while the pointer is over a menu item its letters dissolve into noise.
 * The label is split into characters, each pinned to the width it has at rest so the word
 * keeps its shape, and every character runs its own endless scramble-and-settle loop on a
 * different clock. When the pointer leaves, the loops stop and the real letters return in a
 * quick left-to-right sweep.
 */
import gsap from 'gsap';
import { SplitText } from 'gsap/SplitText';
import { ScrambleTextPlugin } from 'gsap/ScrambleTextPlugin';

gsap.registerPlugin(SplitText, ScrambleTextPlugin);

// --- Tunables ---------------------------------------------------------------------------------
const CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ*#%&<>/'; // pool the noise is drawn from
const CYCLE = [0.6, 1.2]; // seconds of one scramble-and-settle loop, min to max per character
const NOISE_SHARE = 0.85; // share of each loop spent as noise before the letter settles
const REST = [0.1, 0.55]; // seconds of calm between loops, min to max per character
const SPEED = 0.6; // how often the noise re-rolls; higher is faster
const RESOLVE = 0.4; // seconds a character takes to resolve after the pointer leaves
const RESOLVE_STAGGER = 0.028; // seconds between neighbouring characters resolving
// ---------------------------------------------------------------------------------------------

const items = gsap.utils.toArray('[data-item]');
const random = gsap.utils.random;
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Every character gets its own loop between noise and its real letter, on its own clock.
const dissolve = (chars) =>
  chars.map((char) => {
    const letter = char.dataset.letter;
    if (!letter.trim()) return null;
    return gsap.to(char, {
      duration: random(CYCLE[0], CYCLE[1]),
      scrambleText: { text: letter, chars: CHARS, speed: SPEED, revealDelay: NOISE_SHARE },
      repeat: -1,
      repeatDelay: random(REST[0], REST[1]),
      delay: random(0, 0.2),
    });
  });

// Stop the loops where they stand, then sweep the real letters back in from the left.
const settle = (chars) => {
  gsap.getTweensOf(chars).forEach((tween) => tween.kill());
  chars.forEach((char, index) => {
    const letter = char.dataset.letter;
    gsap.to(char, {
      duration: RESOLVE,
      scrambleText: { text: letter, chars: CHARS, speed: 1 },
      delay: index * RESOLVE_STAGGER,
      ease: 'none',
      onComplete: () => {
        char.textContent = letter;
      },
    });
  });
};

document.fonts.ready.then(() => {
  items.forEach((item) => {
    // autoSplit re-splits on resize or a font swap; each new set of characters is pinned again.
    const split = SplitText.create(item.querySelector('[data-scramble]'), {
      type: 'chars',
      autoSplit: true,
      onSplit(self) {
        // Pin each character to its resting width so noise letters do not make the row jitter.
        self.chars.forEach((char) => {
          char.dataset.letter = char.textContent;
          char.style.width = `${char.getBoundingClientRect().width}px`;
        });
      },
    });
    if (reduced) {
      split.revert();
      return;
    }

    let loops = [];
    item.addEventListener('pointerenter', () => {
      loops = dissolve(split.chars).filter(Boolean);
    });
    item.addEventListener('pointerleave', () => {
      loops = [];
      settle(split.chars);
    });
  });
});
