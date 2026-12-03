/**
 * Scale-bounce sequence. Each word of the manifesto pops from zero scale with a back ease
 * overshoot, one after another down the sentence; the finished line holds, collapses away,
 * and the sequence plays again. Words start hidden via gsap.set, and every pop is a
 * fromTo with immediateRender false so building the repeating timeline never pre-hides or
 * pre-shows a word.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const STEP = 0.36; // seconds between the starts of successive pops
const POP = 0.55; // seconds one pop takes
const HOLD = 0.9; // seconds the finished sentence holds
const OUT = 0.45; // seconds the collapse away takes
const OVERSHOOT = 2.2; // back-ease strength; above 1 gives the bounce
// ---------------------------------------------------------------------------------------------

const words = gsap.utils.toArray('.manifesto .w');
gsap.set(words, { scale: 0, autoAlpha: 0 }); // every word waits, hidden, for its turn to pop
const build = (words.length - 1) * STEP + POP;

const timeline = gsap.timeline({ repeat: -1 });
words.forEach((word, i) => {
  timeline.fromTo(
    word,
    { scale: 0, autoAlpha: 1, y: 0, rotation: i % 2 ? 4 : -4 },
    { scale: 1, autoAlpha: 1, y: 0, rotation: 0, duration: POP, ease: `back.out(${OVERSHOOT})`, immediateRender: false },
    i * STEP
  );
});
timeline.to(words, { autoAlpha: 0, y: -16, duration: OUT, ease: 'power2.in' }, build + HOLD);
