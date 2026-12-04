/**
 * Italic slant morph. The vendored fonts carry no true italic axis, so the pose is built
 * instead: on hover each letter skews back on its baseline while the variable weight of
 * Mona Sans ramps from light to heavy with a small stagger, and the whole word adds a few
 * degrees of slant that follows the pointer as it travels across. Leaving the word eases
 * everything home.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SLANT = -13;        // degrees each letter skews at full hover
const POINTER_SLANT = 6;  // extra degrees, scaled by how far left or right the pointer sits
const WEIGHT_REST = 300;  // Mona Sans weight at rest, matching the CSS
const WEIGHT_HOVER = 860; // Mona Sans weight at full hover
const DURATION = 1.5;     // seconds for the weight and skew morph
const STAGGER = 0.07;     // seconds between letters, so the pose travels through the word
const EASE = 'power3.inOut';
const FOLLOW = 0.6;       // seconds the pointer slant lags behind the pointer
// -----------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const word = document.querySelector('[data-wordmark]');

const raw = word.textContent.trim();
word.textContent = '';
const chars = [...raw].map((ch) => {
  const span = document.createElement('span');
  span.className = 'ch';
  span.textContent = ch;
  word.appendChild(span);
  return span;
});

gsap.set(chars, { transformOrigin: '50% 88%' });
gsap.set(word, { transformOrigin: '50% 88%' });

// Letters: one staggered morph per hover, eased home on leave.
let morph = null;
const pointerSkew = gsap.quickTo(word, 'skewX', { duration: FOLLOW, ease: 'power2.out' });

function hover() {
  if (morph) morph.kill();
  morph = gsap.to(chars, {
    skewX: SLANT,
    fontWeight: WEIGHT_HOVER,
    duration: DURATION,
    ease: EASE,
    stagger: STAGGER,
    overwrite: 'auto',
  });
}

function trackPointer(event) {
  const box = word.getBoundingClientRect();
  const local = (event.clientX - box.left) / box.width - 0.5;
  pointerSkew(local * 2 * POINTER_SLANT);
}

function rest() {
  if (morph) morph.kill();
  morph = gsap.to(chars, {
    skewX: 0,
    fontWeight: WEIGHT_REST,
    duration: DURATION * 0.8,
    ease: EASE,
    overwrite: 'auto',
  });
  pointerSkew(0);
}

if (!reduced) {
  word.addEventListener('pointerenter', hover);
  word.addEventListener('pointermove', trackPointer);
  word.addEventListener('pointerleave', rest);
}
