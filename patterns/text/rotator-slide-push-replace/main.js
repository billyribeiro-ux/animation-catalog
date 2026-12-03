/**
 * Slide-push rotator. The incoming word is appended after the one on stage, then the whole
 * train translates left by the current word's width plus the gap: the new word physically
 * shoves the old one out of the clipped line. When the train comes to rest it snaps back to
 * zero and the spent word is removed, so the next push starts from the same origin.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PUSH = 0.95; // seconds the shove takes
const HOLD = 0.56; // seconds the line rests before the next shove
const EASE = 'power4.inOut'; // curve of the shove
const WORDS = ['SOUND', 'LIGHT', 'BASS', 'ECHO', 'NEON', 'BODY'];
// ---------------------------------------------------------------------------------------------

const train = document.querySelector('[data-train]');
let current = train.firstElementChild;
let index = 0;

const gapPx = () => parseFloat(getComputedStyle(train).columnGap) || 0;

function push() {
  index = (index + 1) % WORDS.length;
  const next = document.createElement('span');
  next.className = 'word';
  next.textContent = WORDS[index];
  train.appendChild(next);
  gsap.to(train, {
    x: -(current.offsetWidth + gapPx()),
    duration: PUSH,
    ease: EASE,
    onComplete() {
      gsap.set(train, { x: 0 });
      current.remove();
      current = next;
      gsap.delayedCall(HOLD, push);
    },
  });
}

gsap.delayedCall(0.9, push);
