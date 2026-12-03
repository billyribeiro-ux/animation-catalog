/**
 * Words Soft Fade Up: a serif stanza is split into words that rest softly recessed; hovering
 * the stanza card plays a long, gentle staggered fade-up so each word floats into crisp ink,
 * and leaving quietly reverses it.
 */
import gsap from 'gsap';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const WORD_DURATION = 1.35; // seconds one word takes to arrive
const STAGGER = 0.11; // seconds between successive words
const RISE = 24; // pixels each word travels upward
const START_OPACITY = 0.14; // faint resting opacity before hover so the card reads composed
const START_BLUR = 5; // pixels of gentle defocus before each word settles
const EASE = 'sine.out'; // long soft arrival curve
// ---------------------------------------------------------------------------------------------

const card = document.querySelector('[data-poem]');
const stanza = document.querySelector('[data-stanza]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

document.fonts.ready.then(() => {
  const split = SplitText.create(stanza, { type: 'words', wordsClass: 'word' });
  const words = split.words;

  if (reduced) return;

  gsap.set(words, { opacity: START_OPACITY, y: RISE, filter: `blur(${START_BLUR}px)` });

  const reveal = gsap.to(words, {
    opacity: 1,
    y: 0,
    filter: 'blur(0px)',
    duration: WORD_DURATION,
    ease: EASE,
    stagger: STAGGER,
    paused: true,
  });

  card.addEventListener('pointerenter', () => reveal.timeScale(1).play());
  card.addEventListener('pointerleave', () => reveal.timeScale(1.6).reverse());
});
