/**
 * Flip swap: one word lives in a fixed-width cell inside the headline. The current word tips
 * back around its horizontal axis until it is edge-on, then the next word tips forward into
 * place, like the flap of a departure board.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const WORDS = ['move', 'shimmer', 'swing', 'land'];
const TIP = 92; // degrees each word tips; 90 is exactly edge-on
const HALF = 0.34; // seconds for one word to tip out, and for the next to tip in
const HOLD = 0.9; // seconds a word rests between flips
const FIRST_DELAY = 0.8; // seconds before the first flip
const PERSPECTIVE = 700; // pixels; lower is more dramatic
// ---------------------------------------------------------------------------------------------

const cell = document.querySelector('.flip');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** One face of the flap, sized to the cell and hidden until its turn. */
const face = (text) => {
  const el = document.createElement('span');
  el.className = 'face';
  el.textContent = text;
  cell.appendChild(el);
  gsap.set(el, { transformPerspective: PERSPECTIVE });
  return el;
};

if (!reduced) {
  let current = face(WORDS[0]);
  let index = 0;
  current.classList.add('is-on');

  const flip = () => {
    const next = face(WORDS[(index = (index + 1) % WORDS.length)]);
    const out = current;
    next.classList.add('is-on');
    gsap
      .timeline({ onComplete: flip, onCompleteDelay: HOLD })
      .to(out, { rotationX: -TIP, duration: HALF, ease: 'power2.in' })
      .set(out, { display: 'none' })
      .fromTo(next, { rotationX: TIP }, { rotationX: 0, duration: HALF, ease: 'power2.out' }, HALF)
      .add(() => out.remove(), HALF * 2);
    current = next;
  };
  gsap.delayedCall(FIRST_DELAY, flip);
} else {
  face(WORDS[0]).classList.add('is-on');
}
