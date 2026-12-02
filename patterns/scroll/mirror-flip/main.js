/**
 * Mirror flip. A card rotates about its horizontal axis as the page scrolls: it foreshortens,
 * passes through edge-on, and lands on the picture printed on its back, already upright. A
 * second copy of the card, mirrored below, turns in step and fades out like a reflection.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.8; // seconds the card lags behind the scroll
const TURNS = 180; // degrees of rotation; 180 swaps front for back, 360 returns to the front
const HOLD = 0.06; // share of the scroll held on each face before the turn starts and after it ends
// ---------------------------------------------------------------------------------------------

const card = document.querySelector('[data-card]');
const mirror = document.querySelector('[data-mirror]');
const angleEl = document.querySelector('[data-angle]');
const faceEl = document.querySelector('[data-face]');

// The reflection is a clone of the card so the two can never drift apart.
const clone = card.cloneNode(true);
mirror.appendChild(clone);
const cards = [card, clone];

const clamp01 = (value) => Math.min(1, Math.max(0, value));
const state = { p: 0 };

function render() {
  const angle = TURNS * clamp01((state.p - HOLD) / (1 - HOLD * 2));
  const flipped = angle > 90; // past edge-on the back face is what faces the visitor
  const transform = `rotateX(${angle}deg)`;
  for (const element of cards) {
    element.style.transform = transform;
    element.classList.toggle('is-flipped', flipped);
  }
  angleEl.textContent = `${String(Math.round(angle)).padStart(3, '0')}°`;
  faceEl.textContent = flipped ? 'Back · Tessellation' : 'Front · Overlap';
}

render();

if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  state.p = 1;
  render();
} else {
  gsap
    .timeline({
      defaults: { duration: 1, ease: 'none' },
      scrollTrigger: { trigger: '[data-track]', start: 'top top', end: 'bottom bottom', scrub: SCRUB },
    })
    .to(state, { p: 1, onUpdate: render }, 0);
}
