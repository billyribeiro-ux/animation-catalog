/**
 * Depth-stack slideshow.
 *
 * The deck is a perspective stage. One click pushes the front plate straight back in Z
 * onto a visible stack (each slot climbs a little and tilts, so the pile reads as a
 * physical file of photographs) while every plate behind steps one slot forward. All
 * plates move in a single timeline so the filing reads as one move.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const STEP_Z = 180; // px of Z depth between stack slots
const STEP_RISE = 38; // px the stack climbs per slot
const STEP_TILT = 1.7; // degrees of backward tilt per slot
const DURATION = 1.5; // seconds for one filing move
const STAGGER = 0.04; // seconds between plates starting their move
const EASE = 'power3.inOut';
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const deck = document.querySelector('[data-deck]');
const slides = [...deck.querySelectorAll('.slide')];
const counter = document.querySelector('[data-counter]');
const n = slides.length;

// slots[i] holds the stack slot of slide i; slot 0 is the front of the deck.
const slots = slides.map((_, i) => i);
const seat = (slot) => ({
  z: -slot * STEP_Z,
  y: -slot * STEP_RISE,
  rotationX: -slot * STEP_TILT,
});

// Starting state with plain gsap.set, before any timeline is built.
slides.forEach((el, i) => gsap.set(el, seat(slots[i])));

let busy = false;
let front = slots.indexOf(0);

stage.addEventListener('click', () => {
  if (busy) return;
  busy = true;

  // Everyone moves one slot back; the front plate wraps to the deepest slot.
  for (let i = 0; i < n; i++) slots[i] = (slots[i] + n - 1) % n;
  front = slots.indexOf(0);

  slides.forEach((el, i) => el.classList.toggle('is-front', slots[i] === 0));
  counter.textContent = `Plate ${String(front + 1).padStart(2, '0')} / ${String(n).padStart(2, '0')}`;

  const tl = gsap.timeline({ onComplete() { busy = false; } });
  slides.forEach((el, i) => {
    tl.to(el, { ...seat(slots[i]), duration: DURATION, ease: EASE }, i * STAGGER);
  });
});
