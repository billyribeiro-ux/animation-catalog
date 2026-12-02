/**
 * Slot machine: a fixed-height window shows one line of a vertical stack of words. Every roll
 * moves the stack up by exactly one cell with a long in-out ease; a clone of the first word
 * waits below the last, and when the stack lands on it the transform is reset to zero, so the
 * reel runs forever without a visible seam.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FIRST_ROLL = 0.55; // seconds after load before the first roll
const EVERY = 1.55; // seconds a word rests before the next roll
const ROLL = 0.85; // seconds one roll takes
const EASE = 'power4.inOut'; // the mechanical in-out of the reel
// ---------------------------------------------------------------------------------------------

const slot = document.querySelector('[data-slot]');
const stack = document.querySelector('[data-stack]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

document.fonts.ready.then(() => {
  // Clone of the first word closes the loop; the stack is one cell taller than the word list.
  stack.appendChild(stack.firstElementChild.cloneNode(true));
  const cells = [...stack.children];
  const step = 100 / cells.length; // yPercent of the stack that equals one cell

  let index = 0;
  const roll = () => {
    index += 1;
    gsap.to(stack, {
      yPercent: -step * index,
      duration: ROLL,
      ease: EASE,
      onComplete() {
        // Landed on the clone: snap back to the identical first word.
        if (index >= cells.length - 1) {
          index = 0;
          gsap.set(stack, { yPercent: 0 });
        }
      },
    });
    setTimeout(roll, (ROLL + EVERY) * 1000);
  };

  if (!reduced) setTimeout(roll, FIRST_ROLL * 1000);
});
