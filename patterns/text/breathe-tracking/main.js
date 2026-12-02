/**
 * Breathe tracking. The wordmark's letter-spacing widens and narrows on a slow sine loop, so
 * the word appears to inhale and exhale around its own centre. Letter-spacing adds a trailing
 * gap after the last letter, which would pull the word off centre as it swells — an equal
 * padding-left, tweened on the same clock, keeps it optically centred.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const TRACK_MIN = '0.06em'; // letter-spacing at the tightest point of the breath
const TRACK_MAX = '0.5em'; // letter-spacing at the widest point of the breath
const CYCLE = 1.9; // seconds for one breath out and back in
// ---------------------------------------------------------------------------------------------

const word = document.querySelector('[data-breathe]');

gsap.fromTo(
  word,
  { letterSpacing: TRACK_MIN, paddingLeft: TRACK_MIN },
  {
    letterSpacing: TRACK_MAX,
    paddingLeft: TRACK_MAX,
    duration: CYCLE,
    ease: 'sine.inOut',
    yoyo: true,
    repeat: -1,
  },
);
