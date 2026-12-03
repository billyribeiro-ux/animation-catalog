/**
 * Card expand and collapse with GSAP Flip: captures the grid cards and their media frames
 * before toggling the expanded full-width spread class, then morphs every card smoothly into
 * place while fading the extended colophon panel in or out.
 */
import gsap from 'gsap';
import { Flip } from 'gsap/Flip';

gsap.registerPlugin(Flip);

// --- Tunables ---------------------------------------------------------------------------------
const EXPAND_DURATION = 1.8; // seconds for the card spread and sibling reflow
const FLIP_EASE = 'power3.inOut'; // easing curve for the Flip layout morph
const DETAIL_DELAY = 0.55; // seconds into expansion before detail copy fades in
// ---------------------------------------------------------------------------------------------

const grid = document.querySelector('[data-grid]');
const cards = [...document.querySelectorAll('[data-card]')];

let expandedCard = null;
let activeFlip = null;

function toggleCard(card) {
  if (activeFlip) activeFlip.progress(1).kill();

  const state = Flip.getState(cards);
  const collapsing = expandedCard === card;

  cards.forEach((c) => {
    const isTarget = !collapsing && c === card;
    c.classList.toggle('is-expanded', isTarget);
    const btn = c.querySelector('[data-toggle]');
    btn.textContent = isTarget ? 'Collapse ×' : 'Expand edition +';
  });

  expandedCard = collapsing ? null : card;
  grid.classList.toggle('has-expanded', expandedCard !== null);

  if (expandedCard) {
    const details = expandedCard.querySelector('[data-details]');
    gsap.set(details, { opacity: 0, y: 12 });
    gsap.to(details, {
      opacity: 1,
      y: 0,
      duration: EXPAND_DURATION * 0.5,
      delay: DETAIL_DELAY,
      ease: 'power3.out',
    });
  }

  activeFlip = Flip.from(state, {
    duration: EXPAND_DURATION,
    ease: FLIP_EASE,
    absolute: true,
    prune: true,
  });
}

cards.forEach((card) => {
  card.querySelector('[data-toggle]').addEventListener('click', () => toggleCard(card));
});
