/**
 * Card morph to modal: GSAP Flip captures a grid card's geometry, reparents it into a centered
 * modal host while leaving its grid slot intact, and smoothly interpolates position and size.
 */
import gsap from 'gsap';
import { Flip } from 'gsap/Flip';

gsap.registerPlugin(Flip);

// --- Tunables ---------------------------------------------------------------------------------
const MORPH_DURATION = 1.6; // seconds for the card to morph into the modal
const EASE = 'power3.inOut';
// ---------------------------------------------------------------------------------------------

const cards = [...document.querySelectorAll('[data-morph-card]')];
const backdrop = document.querySelector('[data-backdrop]');
const modalHost = document.querySelector('[data-modal-host]');

let activeCard = null;
let originSlot = null;

function openCard(card) {
  if (activeCard) return;
  activeCard = card;
  originSlot = card.parentElement;

  const extra = card.querySelector('[data-extra]');
  const state = Flip.getState([card, card.querySelector('.card-media'), card.querySelector('.card-content')]);

  modalHost.appendChild(card);
  backdrop.classList.add('is-visible');
  gsap.to(backdrop, { opacity: 1, duration: MORPH_DURATION * 0.65, ease: 'power2.out' });

  Flip.from(state, {
    duration: MORPH_DURATION,
    ease: EASE,
    absolute: true,
    nested: true,
  });

  gsap.fromTo(
    extra,
    { opacity: 0, y: 14 },
    { opacity: 1, y: 0, duration: 0.55, delay: MORPH_DURATION * 0.55, ease: 'power2.out' }
  );
}

function closeCard() {
  if (!activeCard || !originSlot) return;
  const card = activeCard;
  const slot = originSlot;
  const extra = card.querySelector('[data-extra]');

  gsap.set(extra, { opacity: 0 });
  const state = Flip.getState([card, card.querySelector('.card-media'), card.querySelector('.card-content')]);

  slot.appendChild(card);
  backdrop.classList.remove('is-visible');
  gsap.to(backdrop, { opacity: 0, duration: MORPH_DURATION * 0.5, ease: 'power2.inOut' });

  Flip.from(state, {
    duration: MORPH_DURATION * 0.75,
    ease: EASE,
    absolute: true,
    nested: true,
    onComplete() {
      activeCard = null;
      originSlot = null;
    },
  });
}

cards.forEach((card) => {
  card.addEventListener('click', (event) => {
    if (event.target.closest('[data-close]')) {
      event.stopPropagation();
      closeCard();
      return;
    }
    openCard(card);
  });
});

backdrop.addEventListener('click', closeCard);
window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') closeCard();
});
