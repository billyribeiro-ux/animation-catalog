/**
 * Card swap Flip list: clicking any queued card swaps its DOM slot with the spotlight card,
 * and GSAP Flip smoothly animates both cards' position and dimensions across the layout.
 */
import gsap from 'gsap';
import { Flip } from 'gsap/Flip';

gsap.registerPlugin(Flip);

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.6; // seconds for the paired cards to swap slots
const EASE = 'power2.inOut'; // symmetric curve keeping the cross-over clearly visible mid-flight
const LIFT_SHADOW = '0 26px 52px rgba(18, 21, 28, 0.18)'; // elevated shadow during flight
// ---------------------------------------------------------------------------------------------

const featuredSlot = document.querySelector('[data-featured]');
const queueSlot = document.querySelector('[data-queue]');
const cards = [...document.querySelectorAll('[data-card]')];

let swapping = false;

function swapWithFeatured(targetCard) {
  if (swapping) return;
  const currentFeatured = featuredSlot.querySelector('[data-card]');
  if (!currentFeatured || currentFeatured === targetCard) return;
  swapping = true;

  const state = Flip.getState([currentFeatured, targetCard]);

  // Exchange the two cards' exact DOM slots.
  const placeholder = document.createElement('div');
  queueSlot.insertBefore(placeholder, targetCard);
  featuredSlot.appendChild(targetCard);
  queueSlot.insertBefore(currentFeatured, placeholder);
  placeholder.remove();

  gsap.set(targetCard, { zIndex: 12, boxShadow: LIFT_SHADOW });
  gsap.set(currentFeatured, { zIndex: 10, boxShadow: LIFT_SHADOW });

  Flip.from(state, {
    duration: DURATION,
    ease: EASE,
    absolute: true,
    nested: true,
    onComplete: () => {
      gsap.set([targetCard, currentFeatured], { clearProps: 'zIndex,boxShadow' });
      swapping = false;
    },
  });
}

cards.forEach((card) => {
  card.addEventListener('click', () => {
    if (card.parentElement === queueSlot) swapWithFeatured(card);
  });
});
