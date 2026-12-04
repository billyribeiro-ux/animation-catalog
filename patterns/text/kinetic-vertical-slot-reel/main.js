/**
 * Vertical slot reel. A clipped window shows one line of a vertical stack of words; a
 * repeating timeline rolls the stack up one line at a time with a crisp in-out ease, and a
 * duplicate of the first word at the bottom of the stack makes the loop seamless.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const WORDS = ['craft', 'build', 'launch', 'refine'];
const ROLL = 0.62; // seconds one word takes to roll into place
const HOLD = 1.2; // seconds the settled word holds before the next roll
const EASE = 'power4.inOut'; // a strong in-out reads as a mechanical snap
// ---------------------------------------------------------------------------------------------

const track = document.querySelector('[data-track]');

document.fonts.ready.then(() => {
  const items = [...WORDS, WORDS[0]]; // duplicate the first word so the loop lands back on it
  track.innerHTML = items.map((word) => `<span class="reel-cell">${word}</span>`).join('');

  const step = 100 / items.length; // one line, as a share of the whole stack
  const period = ROLL + HOLD;
  const tl = gsap.timeline({ repeat: -1 });
  items.slice(1).forEach((_, i) => {
    tl.to(track, { yPercent: -step * (i + 1), duration: ROLL, ease: EASE }, i * period + HOLD);
  });
});
