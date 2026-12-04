/**
 * Pill background slide. One rounded capsule lives behind the nav row and glides under
 * whichever word the pointer rests on, pressing flat while it travels and relaxing when it
 * arrives. The word under the capsule flips to the paper colour just before the pill
 * reaches it, so the label never sits cream-on-cream. Measured from offsetLeft/offsetWidth,
 * so it follows reflow without its own resize code.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SLIDE = 0.85;   // seconds for the capsule to cross the row
const EASE = 'expo.inOut';
const SQUASH = 0.78;  // how flat the capsule presses while it travels
const FADE = 0.25;    // seconds for the capsule to appear the first time
const COLOR_AT = 0.7; // share of the slide after the new word flips to paper
// -----------------------------------------------------------------------------------------------

const row = document.querySelector('[data-nav]');
const pill = document.querySelector('[data-pill]');
const words = [...row.querySelectorAll('.word')];
const INK = '#171512';
const PAPER = '#f4f1ea';

gsap.set(pill, { yPercent: -50, x: 0, width: 0, transformOrigin: '50% 50%' });

let timeline = null;

function moveTo(target) {
  const x = target.offsetLeft;
  const w = target.offsetWidth;
  if (timeline) timeline.kill();
  timeline = gsap.timeline();
  timeline
    .to(pill, { opacity: 1, duration: FADE }, 0)
    .to(pill, { x, width: w, duration: SLIDE, ease: EASE }, 0)
    .to(pill, { scaleY: SQUASH, duration: SLIDE / 2, ease: 'power2.in' }, 0)
    .to(pill, { scaleY: 1, duration: SLIDE / 2, ease: 'power2.out' }, SLIDE / 2);
  words.forEach((word) => {
    gsap.to(word, {
      color: word === target ? PAPER : INK,
      duration: 0.35,
      delay: word === target ? SLIDE * COLOR_AT : 0,
      ease: 'power2.out',
      overwrite: 'auto',
    });
  });
}

row.addEventListener('pointerover', (event) => {
  const word = event.target.closest('.word');
  if (word) moveTo(word);
});
row.addEventListener('pointerleave', () => {
  gsap.to(pill, { opacity: 0, duration: 0.3, overwrite: 'auto' });
  words.forEach((word) => gsap.to(word, { color: INK, duration: 0.35, overwrite: 'auto' }));
});
