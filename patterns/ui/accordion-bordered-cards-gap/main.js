/**
 * Bordered accordion cards in a tight stack. The open card earns breathing room by easing
 * extra margin above and below itself while its shadow deepens and its siblings step back, so
 * the stack visibly separates around the expanded item instead of just growing. One card is
 * open at a time.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const OPEN = 1.7;        // seconds a card takes to expand or collapse
const SEPARATION = 18;   // extra px of margin above and below the open card
const DIM = 0.72;        // opacity of the sibling cards while one is open
const REST_SHADOW = '0 1px 2px rgba(24, 34, 54, 0.06)';
const LIFT_SHADOW = '0 22px 44px -20px rgba(24, 34, 54, 0.32)';
const EASE = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const cards = [...document.querySelectorAll('[data-card]')];
let active = null;

function openCard(card) {
  card.classList.add('open');
  card.querySelector('.card-head').setAttribute('aria-expanded', 'true');
  gsap.to(card.querySelector('.card-panel'), { height: 'auto', duration: OPEN, ease: EASE, overwrite: true });
  gsap.to(card, {
    marginTop: SEPARATION,
    marginBottom: SEPARATION,
    boxShadow: LIFT_SHADOW,
    borderColor: '#ccd6e2',
    duration: OPEN,
    ease: EASE,
    overwrite: true,
  });
  gsap.to(card.querySelector('.chev'), { rotation: 180, duration: OPEN * 0.8, ease: EASE, overwrite: true });
  gsap.to(cards.filter((other) => other !== card), { opacity: DIM, duration: OPEN * 0.75, ease: EASE, overwrite: true });
}

function closeCard(card) {
  card.classList.remove('open');
  card.querySelector('.card-head').setAttribute('aria-expanded', 'false');
  gsap.to(card.querySelector('.card-panel'), { height: 0, duration: OPEN * 0.85, ease: EASE, overwrite: true });
  gsap.to(card, {
    marginTop: 0,
    marginBottom: 0,
    boxShadow: REST_SHADOW,
    borderColor: '#dfe4eb',
    duration: OPEN * 0.85,
    ease: EASE,
    overwrite: true,
  });
  gsap.to(card.querySelector('.chev'), { rotation: 0, duration: OPEN * 0.7, ease: EASE, overwrite: true });
}

cards.forEach((card) => {
  gsap.set(card.querySelector('.card-panel'), { height: 0 });
  card.querySelector('.card-head').addEventListener('click', () => {
    if (active === card) {
      closeCard(card);
      active = null;
      return;
    }
    if (active) closeCard(active);
    openCard(card);
    active = card;
  });
});
