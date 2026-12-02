/**
 * Spotlight cards: one light follows the pointer across a row of cards. Wherever it reaches it
 * lights the one-pixel border of every card, across the gaps, and uncovers a fully lit copy of
 * each card's content inside its circle. Keyboard focus inside a card lights the whole card.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const RADIUS = 380; // px radius of the light
const FOLLOW = 0.35; // seconds the light takes to catch up with the pointer
const FOLLOW_EASE = 'power3.out';
const OPEN = { duration: 0.7, ease: 'back.out(1.5)' }; // how the light switches on
const CLOSE = { duration: 0.35, ease: 'power2.in' }; // and switches off
// ---------------------------------------------------------------------------------------------

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const grid = document.querySelector('[data-spotlight]');
const cards = [...grid.querySelectorAll('.card')];
const links = cards.map((card) => card.querySelector('a'));

// Each card gets a lit twin of its own content. It is decoration: hidden from assistive
// technology and unfocusable, since the real content stays underneath.
cards.forEach((card) => {
  const lit = card.querySelector('.card__body').cloneNode(true);
  lit.classList.add('card__lit');
  lit.setAttribute('aria-hidden', 'true');
  lit.querySelector('a').tabIndex = -1;
  card.append(lit);
});

// The light's position is kept relative to the grid; each card is told where that falls inside
// it, so a light outside a card still reaches in over its border.
const light = { x: 0, y: 0, r: 0 };
let offsets = [];
const measure = () => {
  const origin = grid.getBoundingClientRect().left;
  const top = grid.getBoundingClientRect().top;
  offsets = cards.map((card) => {
    const box = card.getBoundingClientRect();
    return { left: box.left - origin, top: box.top - top, width: box.width, height: box.height };
  });
};
measure();
window.addEventListener('resize', measure);

const paint = () => {
  cards.forEach((card, index) => {
    const { left, top } = offsets[index];
    card.style.setProperty('--x', `${light.x - left}px`);
    card.style.setProperty('--y', `${light.y - top}px`);
    card.style.setProperty('--r', `${light.r}px`);
  });
};

const follow = { duration: reducedMotion ? 0 : FOLLOW, ease: FOLLOW_EASE, onUpdate: paint };
const toX = gsap.quickTo(light, 'x', follow);
const toY = gsap.quickTo(light, 'y', follow);
const reach = (radius, how) => gsap.to(light, { r: radius, ...how, duration: reducedMotion ? 0 : how.duration, onUpdate: paint, overwrite: 'auto' });

const local = (event) => {
  const box = grid.getBoundingClientRect();
  return { x: event.clientX - box.left, y: event.clientY - box.top };
};

grid.addEventListener('pointerenter', (event) => {
  if (event.pointerType !== 'mouse') return;
  measure();
  const { x, y } = local(event);
  // Arrive under the pointer at once, then open the light from there.
  gsap.set(light, { x, y });
  toX(x, x);
  toY(y, y);
  reach(RADIUS, OPEN);
});

grid.addEventListener(
  'pointermove',
  (event) => {
    if (event.pointerType !== 'mouse') return;
    const { x, y } = local(event);
    toX(x);
    toY(y);
  },
  { passive: true },
);

grid.addEventListener('pointerleave', (event) => {
  if (event.pointerType !== 'mouse') return;
  reach(0, CLOSE);
});

// Keyboard: focusing a card's link lights that whole card, and only until focus leaves it.
cards.forEach((card, index) => {
  card.addEventListener('focusin', () => {
    if (document.activeElement !== links[index]) return;
    const { left, top, width, height } = offsets[index];
    gsap.killTweensOf(light);
    gsap.set(light, { x: left + width / 2, y: top + height / 2, r: Math.hypot(width, height) / 2 });
    paint();
  });
  card.addEventListener('focusout', () => reach(0, CLOSE));
});
