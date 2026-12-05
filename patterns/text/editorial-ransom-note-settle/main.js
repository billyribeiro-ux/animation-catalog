/**
 * Ransom-note settle. The headline is split into letters, each dressed as a clipping — a
 * different typeface, a tilt, an offset, some on paper chips. A scrubbed ScrollTrigger
 * timeline over a pinned stage snaps the letters into the house typeface one after another
 * (rotation and offset tween with a slight overshoot; the face, colour and chip flip part
 * way through each letter's window, so the whole sequence scrubs cleanly in both
 * directions). A small rule tracks the snap progress.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.5;     // seconds the snap lags behind the scroll
const SNAP_START = 0.08;  // pin progress where the first letter snaps
const SNAP_SPAN = 0.6;    // progress window the letter snaps spread across
const SNAP_DUR = 0.075;   // progress length of one letter's snap
const SNAP_EASE = 'back.out(2.2)';
// ---------------------------------------------------------------------------------------------

const pin = document.querySelector('[data-pin]');
const h1 = document.querySelector('[data-ransom]');
const fill = document.querySelector('[data-fill]');

// Deterministic shuffler so every visitor (and every capture) gets the same ransom note.
function mulberry32(seed) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(7);

const text = h1.textContent;
h1.textContent = '';
const chars = [];
for (const ch of text) {
  if (ch === ' ') {
    h1.appendChild(document.createTextNode(' '));
    continue;
  }
  const span = document.createElement('span');
  span.className = 'ch f' + Math.floor(rand() * 5);
  if (rand() < 0.45) span.classList.add('chip');
  span.textContent = ch;
  h1.appendChild(span);
  span._rot = (rand() * 2 - 1) * (4 + rand() * 10);
  span._y = (rand() * 2 - 1) * 0.1 * parseFloat(getComputedStyle(h1).fontSize);
  chars.push(span);
}

const startAt = (i) => SNAP_START + (i / (chars.length - 1)) * SNAP_SPAN;

function setClean(el, want) {
  if (el._clean === want) return;
  el._clean = want;
  el.classList.toggle('clean', want);
}

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

if (reduced) {
  gsap.set(chars, { rotation: 0, y: 0 });
  chars.forEach((el) => setClean(el, true));
} else {
  // The ransom state is the starting state, applied before any timeline exists.
  gsap.set(chars, { rotation: (i, el) => el._rot, y: (i, el) => el._y });
  gsap.set(h1, { scale: 1.05 });

  const tl = gsap.timeline({
    scrollTrigger: {
      trigger: pin,
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
      onUpdate(self) {
        const p = self.progress;
        chars.forEach((el, i) => {
          setClean(el, (p - startAt(i)) / SNAP_DUR > 0.45);
        });
        gsap.set(fill, { scaleX: p });
      },
    },
  });
  tl.to(h1, { scale: 1, duration: 0.5, ease: 'power2.inOut' }, 0.05);
  chars.forEach((el, i) => {
    tl.to(el, { rotation: 0, y: 0, duration: SNAP_DUR, ease: SNAP_EASE }, startAt(i));
  });
}
