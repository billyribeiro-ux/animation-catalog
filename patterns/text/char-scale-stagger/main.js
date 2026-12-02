/**
 * Char scale stagger: a headline is split into characters after the fonts are ready and each
 * one pops up from its baseline with an overshooting scale, one after another.
 */
import gsap from 'gsap';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 0.8; // seconds for one character to pop in
const STAGGER = 0.05; // seconds between characters
const FROM = 'start'; // stagger origin: 'start', 'center', 'edges' or 'random'
const EASE = 'back.out(2.4)'; // the overshoot that makes it pop
const ORIGIN = '50% 85%'; // characters grow up from near their baseline
const FOLLOW_AT = 0.9; // seconds before the headline finishes that the copy starts to fade in
// ---------------------------------------------------------------------------------------------

const title = document.querySelector('.title');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

document.fonts.ready.then(() => {
  // Words are wrapped too, so a headline can never break in the middle of a word.
  const { chars } = SplitText.create(title, { type: 'words,chars' });
  if (reduced) {
    title.style.visibility = 'visible';
    return;
  }
  const pop = gsap.from(chars, {
    scale: 0,
    duration: DURATION,
    ease: EASE,
    transformOrigin: ORIGIN,
    stagger: { each: STAGGER, from: FROM },
  });
  // The headline is hidden until the split exists, so nothing flashes before the first frame.
  title.style.visibility = 'visible';
  gsap.from('.follow', {
    y: 26,
    opacity: 0,
    duration: 0.9,
    ease: 'power3.out',
    stagger: 0.12,
    delay: Math.max(0, pop.duration() - FOLLOW_AT),
  });
});
