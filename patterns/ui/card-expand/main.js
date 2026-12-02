/**
 * Card expand: clicking a card grows it in place and squeezes its neighbours, then a details
 * panel wipes across the picture. Flip records the row before and after the class change and
 * tweens every card from one layout to the other, so the row never jumps.
 */
import gsap from 'gsap';
import { Flip } from 'gsap/Flip';

gsap.registerPlugin(Flip);

// --- Tunables ---------------------------------------------------------------------------------
const EXPAND = 0.85; // seconds for the row to settle into its new layout
const PANEL = 0.7; // seconds for the details panel to wipe across the picture
const PANEL_DELAY = 0.14; // seconds before the panel starts, so the card is already growing
const CONTENT_DELAY = 0.32; // seconds before the panel's text arrives
const STAGGER = 0.045; // seconds between lines of detail
const EASE = 'power3.inOut';
// ---------------------------------------------------------------------------------------------

const row = document.querySelector('[data-row]');
const cards = gsap.utils.toArray('[data-card]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const seconds = (value) => (reduced ? 0 : value);
let openCard = null;

gsap.set('[data-detail]', { autoAlpha: 0, clipPath: 'inset(0% 0% 0% 100%)' });

function toggle(card) {
  const next = card === openCard ? null : card;
  const state = Flip.getState(cards);
  const leaving = openCard;
  openCard = next;

  row.classList.toggle('has-open', Boolean(next));
  cards.forEach((item) => {
    const isOpen = item === next;
    item.classList.toggle('is-open', isOpen);
    item.setAttribute('aria-expanded', String(isOpen));
  });

  // The row: every card tweens from its old box to its new one, widths included.
  Flip.from(state, { duration: seconds(EXPAND), ease: EASE, absolute: true });

  if (leaving) {
    gsap.to(leaving.querySelector('[data-detail]'), { autoAlpha: 0, duration: 0.25, overwrite: true });
    gsap.fromTo(
      leaving.querySelector('[data-caption]'),
      { autoAlpha: 0 },
      { autoAlpha: 1, duration: 0.6, delay: seconds(0.2), overwrite: true },
    );
  }
  if (next) {
    const detail = next.querySelector('[data-detail]');
    gsap.to(next.querySelector('[data-caption]'), { autoAlpha: 0, duration: 0.3, overwrite: true });
    gsap
      .timeline()
      .fromTo(
        detail,
        { autoAlpha: 1, clipPath: 'inset(0% 0% 0% 100%)' },
        { clipPath: 'inset(0% 0% 0% 0%)', duration: seconds(PANEL), ease: EASE },
        seconds(PANEL_DELAY),
      )
      .fromTo(
        detail.children,
        { y: 18, autoAlpha: 0 },
        { y: 0, autoAlpha: 1, duration: seconds(0.55), ease: 'power3.out', stagger: seconds(STAGGER) },
        seconds(CONTENT_DELAY),
      );
  }
}

cards.forEach((card) => {
  card.addEventListener('click', (event) => {
    if (event.target.closest('[data-detail]')) return; // the panel's own controls handle themselves
    toggle(card);
  });
  card.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      toggle(card);
    }
  });
  card.querySelector('[data-close]').addEventListener('click', () => toggle(null));
  card.querySelector('.card__cta').addEventListener('click', (event) => event.preventDefault());
});

window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && openCard) toggle(null);
});
