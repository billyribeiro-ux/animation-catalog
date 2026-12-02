/**
 * Pricing cards dealt from a fanned center stack into a 3-column grid on scroll.
 *
 * Initial stacked poses are set with plain gsap.set before building one 0..1 ScrollTrigger
 * timeline, so every card lifts, straightens, and lands with deliberate stagger while its
 * feature checklist cascades in.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.85; // seconds the deal lags behind scroll
const CARD_SPAN = 0.44; // fraction of the timeline each card spends flying into its slot
const CARD_STAGGER = 0.24; // fraction offset between successive cards leaving the deck
const STACK_ANGLES = [-6, 3, 11]; // resting fan angles (deg) while stacked at scroll 0
const STACK_Y = [14, 34, 56]; // vertical offsets (px) of cards in the initial deck
// ---------------------------------------------------------------------------------------------

const cards = [...document.querySelectorAll('[data-card]')];
const meter = document.querySelector('[data-meter]');
const caption = document.querySelector('[data-caption]');
const billBtns = [...document.querySelectorAll('[data-bill]')];
const priceEls = [...document.querySelectorAll('[data-price]')];

// Measure how far each card starts from the center column so all three stack cleanly together.
const deckShiftX = (index) => (1 - index) * 340;

cards.forEach((card, index) => {
  gsap.set(card, {
    x: deckShiftX(index),
    y: STACK_Y[index],
    rotation: STACK_ANGLES[index],
    scale: 0.94 - index * 0.04,
    opacity: index === 0 ? 1 : 0.88 - index * 0.14,
  });
  const feats = card.querySelectorAll('[data-feat]');
  gsap.set(feats, { opacity: index === 0 ? 1 : 0.35, y: index === 0 ? 0 : 8 });
});

const timeline = gsap.timeline({
  defaults: { duration: 1 },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      gsap.set(meter, { scaleX: self.progress });
      if (self.progress < 0.2) caption.textContent = 'Stacked deck · scroll to deal plans';
      else if (self.progress < 0.85) caption.textContent = 'Dealing plans · 3 tiers';
      else caption.textContent = 'All 3 plans dealt · compare features';
    },
  },
});

cards.forEach((card, index) => {
  const start = index * CARD_STAGGER;
  const feats = card.querySelectorAll('[data-feat]');

  timeline.to(
    card,
    {
      x: 0,
      y: 0,
      rotation: 0,
      scale: 1,
      opacity: 1,
      duration: CARD_SPAN,
      ease: 'power2.out',
    },
    start
  );

  timeline.to(
    feats,
    {
      opacity: 1,
      y: 0,
      duration: 0.18,
      stagger: 0.03,
      ease: 'power2.out',
    },
    start + CARD_SPAN * 0.45
  );
});

billBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    const mode = btn.dataset.bill;
    billBtns.forEach((b) => b.classList.toggle('active', b === btn));
    priceEls.forEach((el) => {
      gsap.fromTo(
        el,
        { y: -8, opacity: 0.2 },
        {
          y: 0,
          opacity: 1,
          duration: 0.32,
          ease: 'power2.out',
          onStart() {
            el.textContent = el.dataset[mode];
          },
        }
      );
    });
  });
});
