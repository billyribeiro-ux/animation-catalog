/**
 * Char opacity stagger: a headline is split into characters after the fonts are ready and each
 * one fades up into place, one after another. The quietest of the letter-by-letter entrances.
 */
import gsap from 'gsap';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 0.8; // seconds for one character to fade in
const STAGGER = 0.07; // seconds between characters
const DRIFT = 0.16; // em a character rises while it fades; 0 for a pure fade
const EASE = 'power2.out';
const FROM = 'start'; // stagger origin: 'start', 'center', 'edges' or 'random'
const FOLLOW_AT = 0.7; // seconds before the headline finishes that the footer fades in
// ---------------------------------------------------------------------------------------------

const title = document.querySelector('.title');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

document.fonts.ready.then(() => {
  // Words are wrapped too, so a headline can never break in the middle of a word.
  const { chars } = SplitText.create(title, { type: 'words,chars' });
  if (reduced) {
    title.style.visibility = 'visible';
    gsap.set('.follow', { opacity: 1 });
    return;
  }
  const fade = gsap.from(chars, {
    opacity: 0,
    y: `${DRIFT}em`,
    duration: DURATION,
    ease: EASE,
    stagger: { each: STAGGER, from: FROM },
  });
  // The headline is hidden until the split exists, so nothing flashes before the first frame.
  title.style.visibility = 'visible';
  gsap.to('.follow', {
    opacity: 1,
    duration: 1.1,
    ease: 'power2.out',
    stagger: 0.15,
    delay: Math.max(0, fade.duration() - FOLLOW_AT),
  });
});
