/**
 * Emphasis swap: the words of a stacked headline sit in a light, narrow cut of a variable
 * font. Over time the emphasis moves from one word to the next: weight, width and colour rise
 * on the new word and fall back on the old one.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PERIOD = 1.1; // seconds each word holds the emphasis
const FADE = 0.55; // seconds for the emphasis to move between words
const LOUD = { fontWeight: 900, fontStretch: '120%', color: '#e5322d' };
const QUIET = { fontWeight: 300, fontStretch: '88%', color: '#121820' };
const EASE = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const words = gsap.utils.toArray('.title span');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

if (!reduced) {
  let index = -1;
  const move = () => {
    if (words[index]) gsap.to(words[index], { ...QUIET, duration: FADE, ease: EASE });
    index = (index + 1) % words.length;
    gsap.to(words[index], { ...LOUD, duration: FADE, ease: EASE });
    gsap.delayedCall(PERIOD, move);
  };
  move();
} else {
  gsap.set(words[0], LOUD);
}
