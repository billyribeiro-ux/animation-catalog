/**
 * Card stack deal away transition.
 *
 * The active full-bleed viewport shrinks into a rounded, tilted card and deals off-screen
 * to the left while the next card rises from deeper in the stack and expands cleanly into
 * a full-bleed view.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SHRINK_DURATION = 0.54; // seconds to shrink the outgoing view into a tilted card
const DEAL_DURATION = 0.92; // seconds to deal the tilted card off-screen left
const RISE_DURATION = 1.05; // seconds for the next card to rise and expand full-bleed
const CARD_SCALE = 0.72; // scale of the lifted card before dealing away
const CARD_TILT = -7; // initial tilt angle in degrees as the card lifts
const DEAL_TILT = -18; // exit rotation in degrees as the card flies left
const CARD_RADIUS = 26; // corner radius in px when shrunk into card form
// ---------------------------------------------------------------------------------------------

const cards = [...document.querySelectorAll('[data-card]')];
const trigger = document.querySelector('[data-trigger]');
const triggerLabel = document.querySelector('[data-trigger-label]');

let activeIndex = 0;
let busy = false;

gsap.set(cards[0], {
  zIndex: 5,
  scale: 1,
  xPercent: 0,
  yPercent: 0,
  rotation: 0,
  borderRadius: 0,
  autoAlpha: 1,
});
gsap.set(cards[1], {
  zIndex: 2,
  scale: 0.84,
  xPercent: 0,
  yPercent: 12,
  rotation: 2,
  borderRadius: CARD_RADIUS,
  autoAlpha: 0,
});

function runTransition() {
  if (busy) return;
  busy = true;

  const nextIndex = (activeIndex + 1) % cards.length;
  const currentCard = cards[activeIndex];
  const nextCard = cards[nextIndex];

  // Stage incoming card directly underneath in the stack.
  gsap.set(currentCard, { zIndex: 6 });
  gsap.set(nextCard, {
    zIndex: 3,
    scale: 0.82,
    xPercent: 0,
    yPercent: 14,
    rotation: 2.5,
    borderRadius: CARD_RADIUS,
    autoAlpha: 1,
    boxShadow: '0 30px 80px rgba(0, 0, 0, 0.45)',
  });

  const tl = gsap.timeline({
    onComplete() {
      gsap.set(nextCard, { zIndex: 5, boxShadow: 'none' });
      gsap.set(currentCard, {
        zIndex: 2,
        xPercent: 0,
        yPercent: 12,
        scale: 0.82,
        rotation: 2,
        autoAlpha: 0,
        boxShadow: 'none',
      });
      activeIndex = nextIndex;
      triggerLabel.textContent = activeIndex === 0 ? 'Deal Next Reel' : 'Deal Previous Reel';
      busy = false;
    },
  });

  // Step 1: Outgoing viewport shrinks into a lifted, tilted card.
  tl.to(currentCard, {
    scale: CARD_SCALE,
    rotation: CARD_TILT,
    borderRadius: CARD_RADIUS,
    boxShadow: '0 36px 90px rgba(0, 0, 0, 0.55)',
    duration: SHRINK_DURATION,
    ease: 'power2.inOut',
  }, 0);

  // Step 2: Deal the tilted card off-screen left while the next card rises full-bleed.
  const dealStart = SHRINK_DURATION * 0.85;
  tl.to(currentCard, {
    xPercent: -125,
    yPercent: 8,
    rotation: DEAL_TILT,
    duration: DEAL_DURATION,
    ease: 'power2.inOut',
  }, dealStart);

  tl.to(nextCard, {
    scale: 1,
    yPercent: 0,
    rotation: 0,
    borderRadius: 0,
    duration: RISE_DURATION,
    ease: 'power2.inOut',
  }, dealStart + 0.14);
}

trigger.addEventListener('click', runTransition);
