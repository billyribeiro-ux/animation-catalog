/**
 * Underlined marker sweep: vivid highlighter bands sweep left-to-right behind
 * successive keywords in an editorial pull-quote on a continuous rhythmic loop.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SWEEP_IN = 0.52; // seconds for a highlighter band to sweep across a keyword
const HOLD = 0.55; // seconds each highlighted keyword holds before the next begins
const FADE_OUT = 0.35; // seconds for all bands to retract at the end of a cycle
const EASE_IN = 'power3.out';
const EASE_OUT = 'power2.in';
// ---------------------------------------------------------------------------------------------

const marks = [...document.querySelectorAll('[data-mark]')];
const bands = marks.map((el) => el.querySelector('.mark-band'));
const pips = [...document.querySelectorAll('[data-pip]')];

function setActivePip(index) {
  pips.forEach((pip, i) => pip.classList.toggle('is-active', i === index));
}

gsap.set(bands, { scaleX: 0, transformOrigin: '0% 50%' });

const tl = gsap.timeline({ repeat: -1, repeatDelay: 0.25 });

let cursor = 0;
bands.forEach((band, index) => {
  tl.call(() => setActivePip(index), null, cursor);
  tl.to(
    band,
    {
      scaleX: 1,
      duration: SWEEP_IN,
      ease: EASE_IN,
      transformOrigin: '0% 50%',
    },
    cursor
  );
  cursor += SWEEP_IN + HOLD;
});

// Retract all bands smoothly to the right before looping.
tl.set(bands, { transformOrigin: '100% 50%' }, cursor);
tl.to(
  bands,
  {
    scaleX: 0,
    duration: FADE_OUT,
    stagger: 0.06,
    ease: EASE_OUT,
  },
  cursor
);
tl.set(bands, { transformOrigin: '0% 50%' });
