/**
 * Sticky stacking cards pile.
 *
 * Each card sticks at the same top offset inside one shared deck while a single scrubbed
 * ScrollTrigger timeline progressively scales, lifts and dims every buried card as newer
 * cards arrive on top, forming a layered physical pile without sticky unstick collisions.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.55; // seconds the stack trails the scroll
const SCALE_STEP = 0.045; // scale reduction per card stacked on top
const STACK_OFFSET = 22; // px each buried card peeks upward per layer above it
const DIM_STEP = 0.14; // dark scrim opacity added per layer above a card
// ---------------------------------------------------------------------------------------------

const deck = document.querySelector('[data-deck]');
const cards = gsap.utils.toArray('[data-card]');
const counter = document.querySelector('[data-counter]');
const steps = Math.max(1, cards.length - 1);

// Set initial layering and neutral resting state before building the scrubbed timeline.
cards.forEach((card, index) => {
  gsap.set(card, { zIndex: index + 1, scale: 1, y: 0 });
  const dim = card.querySelector('[data-dim]');
  if (dim) gsap.set(dim, { opacity: 0 });
});

const timeline = gsap.timeline({
  defaults: { ease: 'none' },
  scrollTrigger: {
    trigger: deck,
    start: 'top 128px',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const active = Math.min(cards.length, Math.round(self.progress * steps) + 1);
      counter.textContent = `${String(active).padStart(2, '0')} / ${String(cards.length).padStart(2, '0')}`;
    },
  },
});

// Each card starts receding the instant the next card begins its climb, scaling smoothly
// through the remaining share of the deck so every buried layer stays evenly spaced.
cards.forEach((card, index) => {
  const layersAbove = steps - index;
  if (layersAbove <= 0) return;
  const startAt = index / steps;
  const span = layersAbove / steps;
  const dim = card.querySelector('[data-dim]');

  timeline.to(
    card,
    {
      scale: 1 - layersAbove * SCALE_STEP,
      y: -layersAbove * STACK_OFFSET,
      boxShadow: '0 8px 20px rgba(0, 0, 0, 0.55), 0 0 0 1px rgba(255, 255, 255, 0.06) inset',
      duration: span,
    },
    startAt,
  );

  if (dim) {
    timeline.to(dim, { opacity: layersAbove * DIM_STEP, duration: span }, startAt);
  }
});

// Give incoming cards a deeper drop shadow as they rise onto the pile.
cards.slice(1).forEach((card, idx) => {
  const startAt = idx / steps;
  const span = 1 / steps;
  timeline.fromTo(
    card,
    { boxShadow: '0 40px 90px rgba(0, 0, 0, 0.65), 0 0 0 1px rgba(255, 255, 255, 0.12) inset' },
    { boxShadow: '0 22px 54px rgba(0, 0, 0, 0.45), 0 0 0 1px rgba(255, 255, 255, 0.1) inset', duration: span },
    startAt,
  );
});
