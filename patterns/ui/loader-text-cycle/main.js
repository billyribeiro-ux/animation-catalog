/**
 * Text cycle loader: a stack of words in one clipped line. Each word rolls up out of the mask
 * while the next rolls in from below, so the status keeps changing without ever jumping.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const HOLD = 0.6; // seconds each word rests before it rolls away
const MOVE = 0.45; // seconds for one word to roll out and the next to roll in
const EASE = 'power3.inOut'; // curve of the roll
const TRAVEL = 110; // percent of its own height each word starts outside the mask
const FILL = 26; // seconds the progress line takes to cross the page
// ---------------------------------------------------------------------------------------------

const words = gsap.utils.toArray('[data-word]');
const step = document.querySelector('[data-step]');
const fill = document.querySelector('[data-fill]');

gsap.set(words, { yPercent: TRAVEL });
gsap.set(words[0], { yPercent: 0 });

// One timeline walks through the words in order; the last hand-off brings the first word back,
// so the loop closes on itself.
const timeline = gsap.timeline({ repeat: -1 });
words.forEach((word, index) => {
  const next = (index + 1) % words.length;
  const at = HOLD * (index + 1);
  timeline
    .to(word, { yPercent: -TRAVEL, duration: MOVE, ease: EASE }, at)
    .fromTo(words[next], { yPercent: TRAVEL }, { yPercent: 0, duration: MOVE, ease: EASE, immediateRender: false }, at)
    .call(() => (step.textContent = `${String(next + 1).padStart(2, '0')} / ${String(words.length).padStart(2, '0')}`), [], at + MOVE / 2);
});

gsap.to(fill, { scaleX: 1, duration: FILL, ease: 'none' });
