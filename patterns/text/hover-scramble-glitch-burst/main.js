/**
 * Scramble glitch burst. Each letter of the wordmark tumbles through a pool of symbols
 * with ScrambleTextPlugin and resolves back to its real character, while the word jitters
 * with a stepped RGB-split shadow. The burst re-arms on a short cooldown, so a pointer
 * travelling through the word keeps re-firing it; on its own each burst settles cleanly.
 */
import gsap from 'gsap';
import { ScrambleTextPlugin } from 'gsap/ScrambleTextPlugin';

gsap.registerPlugin(ScrambleTextPlugin);

// --- Tunables ---------------------------------------------------------------------------------
const SYMBOLS = '!<>-_\\/[]{}=+*^?#$%&'; // glyph pool the letters tumble through
const BURST = 1.4;    // seconds one burst takes from first symbol to settled word
const STAGGER = 0.045; // seconds between letters
const REARM = 0.45;   // seconds before a moving pointer may fire another burst
const HOLD = 0.55;    // seconds each letter stays in symbols before it snaps back
const SPEED = 0.5;    // scrambleText symbol churn rate while held
// -----------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const word = document.querySelector('[data-word]');

const raw = word.textContent.trim();
word.textContent = '';
const letters = [...raw].map((ch) => {
  const span = document.createElement('span');
  span.className = 'ch';
  span.textContent = ch;
  word.appendChild(span);
  return span;
});

let timeline = null;
let lastFired = -1e9;

function burst() {
  const now = performance.now() / 1000;
  if (now - lastFired < REARM) return;
  lastFired = now;
  if (timeline) timeline.kill();
  word.classList.add('burst');
  timeline = gsap.timeline({ onComplete: () => word.classList.remove('burst') });
  letters.forEach((span, i) => {
    timeline.to(
      span,
      { duration: BURST, scrambleText: { text: raw[i], chars: SYMBOLS, speed: SPEED, revealDelay: HOLD } },
      i * STAGGER
    );
  });
}

if (!reduced) {
  word.addEventListener('pointerenter', burst);
  word.addEventListener('pointermove', burst);
}
