/**
 * Word rotator: a slot inside a headline swaps one word for the next in an endless vertical
 * roll. Each word slides up and out of a clipped window while the next slides up from below,
 * and a row of small tabs underneath marks which word is on stage.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const HOLD = 1.0; // seconds each word rests before it leaves
const SWAP = 0.5; // seconds the roll from one word to the next takes
const EASE = 'power4.inOut'; // roll curve
const ENTER = 112; // % of its own height the incoming word starts below the window
const EXIT = -112; // % of its own height the outgoing word ends above the window
// ---------------------------------------------------------------------------------------------

const rotator = document.querySelector('[data-rotator]');
const tabs = gsap.utils.toArray('.tab');
const words = gsap.utils.toArray('.slot', rotator).filter((word) => !word.classList.contains('ghost'));
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const STEP = HOLD + SWAP;

// The window is exactly as wide as the longest word, so the line never reflows between swaps.
const fit = () => {
  rotator.style.width = `${Math.ceil(Math.max(...words.map((word) => word.offsetWidth)))}px`;
};

document.fonts.ready.then(() => {
  fit();
  window.addEventListener('resize', fit);
  if (reduced || words.length < 2) return;

  gsap.set(words.slice(1), { yPercent: ENTER });

  // One step per word: mark the tab, rest, then roll this word out and the next one in.
  const roll = gsap.timeline({ repeat: -1, defaults: { ease: EASE, duration: SWAP } });
  words.forEach((word, index) => {
    const next = words[(index + 1) % words.length];
    roll
      .set(next, { yPercent: ENTER }, index * STEP)
      .call(
        () =>
          tabs.forEach((tab, at) => {
            tab.classList.toggle('is-active', at === index % tabs.length);
          }),
        null,
        index * STEP,
      )
      .to(word, { yPercent: EXIT }, index * STEP + HOLD)
      .to(next, { yPercent: 0 }, index * STEP + HOLD);
  });
});
