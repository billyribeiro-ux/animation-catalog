/**
 * Card to page: clicking any card captures its geometry and image frame with GSAP Flip,
 * expands the card into a full-viewport editorial detail page, and reverses cleanly on close.
 */
import gsap from 'gsap';
import { Flip } from 'gsap/Flip';

gsap.registerPlugin(Flip);
gsap.ticker.lagSmoothing(0);

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.45; // seconds for the card to expand into the detail page
const CLOSE_DURATION = 0.9; // seconds to fold back into the index grid
const EASE = 'power2.inOut'; // shared-element morph curve
const REVEAL_DELAY = 0.6; // fraction of DURATION before detail copy enters
const REVEAL_STAGGER = 0.055; // seconds between detail text blocks
// ---------------------------------------------------------------------------------------------

const cards = [...document.querySelectorAll('[data-card]')];
const chrome = document.querySelector('[data-chrome]');
let activeCard = null;
let busy = false;

function openCard(card) {
  if (busy || activeCard) return;
  busy = true;
  activeCard = card;

  const media = card.querySelector('[data-media]');
  const reveals = [...card.querySelectorAll('[data-reveal]')];
  const siblings = cards.filter((item) => item !== card);

  const state = Flip.getState([card, media]);
  card.classList.add('is-open');
  gsap.set(reveals, { autoAlpha: 0, y: 20 });

  gsap.to([chrome, ...siblings], {
    autoAlpha: 0.12,
    scale: 0.96,
    duration: DURATION * 0.65,
    ease: 'power2.out',
  });

  Flip.from(state, {
    duration: DURATION,
    ease: EASE,
    absolute: true,
    nested: true,
    onComplete() {
      gsap.set([chrome, ...siblings], { autoAlpha: 0 });
      busy = false;
    },
  });

  gsap.to(reveals, {
    autoAlpha: 1,
    y: 0,
    duration: DURATION * 0.36,
    stagger: REVEAL_STAGGER,
    delay: DURATION * REVEAL_DELAY,
    ease: 'power3.out',
  });
}

function closeCard() {
  if (busy || !activeCard) return;
  busy = true;

  const card = activeCard;
  const media = card.querySelector('[data-media]');
  const reveals = [...card.querySelectorAll('[data-reveal]')];
  const siblings = cards.filter((item) => item !== card);

  gsap.killTweensOf(reveals);
  gsap.set(reveals, { autoAlpha: 0 });

  const state = Flip.getState([card, media]);
  card.classList.remove('is-open');

  Flip.from(state, {
    duration: CLOSE_DURATION,
    ease: EASE,
    absolute: true,
    nested: true,
    onComplete() {
      activeCard = null;
      busy = false;
    },
  });

  gsap.to([chrome, ...siblings], {
    autoAlpha: 1,
    scale: 1,
    duration: CLOSE_DURATION * 0.7,
    delay: CLOSE_DURATION * 0.25,
    ease: 'power2.out',
  });
}

cards.forEach((card) => {
  card.addEventListener('click', () => {
    if (!card.classList.contains('is-open')) openCard(card);
  });
  card.addEventListener('keydown', (event) => {
    if ((event.key === 'Enter' || event.key === ' ') && !card.classList.contains('is-open')) {
      event.preventDefault();
      openCard(card);
    }
  });
  card.querySelector('[data-close]').addEventListener('click', (event) => {
    event.stopPropagation();
    closeCard();
  });
});

window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') closeCard();
});
