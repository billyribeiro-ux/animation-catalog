/**
 * Staggered card deal onto a tabletop spread.
 *
 * Cards begin stacked tightly in the deck position with subtle physical offsets. Triggering
 * a deal lifts each card in sequence with a slight flight scale and spin before settling it
 * into its measured tabletop slot at a natural resting tilt.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DEAL_DURATION = 0.88; // seconds for a single card to travel from deck to table slot
const STAGGER = 0.28; // seconds between successive cards leaving the deck
const EASE = 'power2.out'; // landing curve as each card settles onto the mat
const LIFT_SCALE = 1.07; // peak mid-flight scale as a card lifts off the deck
const REST_ANGLES = [-2.6, 1.5, -1.1, 2.2, -1.9]; // resting rotation in degrees per slot
const DECK_OFFSET = 3.5; // px offset between stacked cards in the deck
// ---------------------------------------------------------------------------------------------

const mat = document.querySelector('[data-mat]');
const slots = [...document.querySelectorAll('[data-slot]')];
const cards = [...document.querySelectorAll('[data-card]')];
const dealBtn = document.querySelector('[data-deal]');
const statusEl = document.querySelector('[data-status]');

let dealt = false;
let activeTl = null;

function measureGeometry() {
  const matRect = mat.getBoundingClientRect();
  const slotRects = slots.map((slot) => {
    const r = slot.getBoundingClientRect();
    return {
      x: r.left - matRect.left,
      y: r.top - matRect.top,
      w: r.width,
      h: r.height,
    };
  });
  // Anchor the stacked deck neatly in the first slot area slightly inset toward the bottom-left.
  const first = slotRects[0];
  const deck = {
    x: first.x + 12,
    y: first.y + 42,
    w: first.w,
    h: first.h,
  };
  return { slotRects, deck };
}

function placeInDeck() {
  const { deck } = measureGeometry();
  cards.forEach((card, i) => {
    const depth = cards.length - 1 - i;
    gsap.set(card, {
      width: deck.w,
      height: deck.h,
      x: deck.x - depth * DECK_OFFSET,
      y: deck.y + depth * DECK_OFFSET,
      rotation: -5 + depth * 1.4,
      scale: 0.94,
      zIndex: cards.length - i,
      boxShadow: '0 10px 22px rgba(26, 23, 20, 0.14)',
    });
  });
  statusEl.textContent = `Deck stacked · 0 / ${cards.length}`;
  dealBtn.textContent = 'Deal cards';
}

function placeDealtImmediate() {
  const { slotRects } = measureGeometry();
  cards.forEach((card, i) => {
    const target = slotRects[i];
    gsap.set(card, {
      width: target.w,
      height: target.h,
      x: target.x,
      y: target.y,
      rotation: REST_ANGLES[i],
      scale: 1,
      zIndex: i + 1,
      boxShadow: '0 14px 28px rgba(26, 23, 20, 0.13)',
    });
  });
}

function dealCards() {
  if (activeTl) activeTl.kill();
  const { slotRects } = measureGeometry();
  dealt = true;
  dealBtn.textContent = 'Gather deck';

  let landed = 0;
  statusEl.textContent = `Dealing · 0 / ${cards.length}`;

  activeTl = gsap.timeline();
  cards.forEach((card, i) => {
    const target = slotRects[i];
    const startAt = i * STAGGER;

    activeTl.set(card, { zIndex: 20 + i }, startAt);
    activeTl.to(
      card,
      {
        x: target.x,
        y: target.y,
        rotation: REST_ANGLES[i],
        duration: DEAL_DURATION,
        ease: EASE,
        onComplete: () => {
          landed += 1;
          statusEl.textContent =
            landed === cards.length
              ? `Spread dealt · ${cards.length} / ${cards.length}`
              : `Dealing · ${landed} / ${cards.length}`;
        },
      },
      startAt,
    );
    activeTl.to(
      card,
      {
        scale: LIFT_SCALE,
        boxShadow: '0 28px 46px rgba(26, 23, 20, 0.24)',
        duration: DEAL_DURATION * 0.42,
        ease: 'power1.out',
      },
      startAt,
    );
    activeTl.to(
      card,
      {
        scale: 1,
        boxShadow: '0 14px 28px rgba(26, 23, 20, 0.13)',
        duration: DEAL_DURATION * 0.58,
        ease: 'power2.inOut',
      },
      startAt + DEAL_DURATION * 0.42,
    );
  });
}

function gatherCards() {
  if (activeTl) activeTl.kill();
  const { deck } = measureGeometry();
  dealt = false;
  dealBtn.textContent = 'Deal cards';
  statusEl.textContent = `Gathering · 0 / ${cards.length}`;

  activeTl = gsap.timeline({
    onComplete: () => {
      statusEl.textContent = `Deck stacked · 0 / ${cards.length}`;
    },
  });
  cards.forEach((card, i) => {
    const depth = cards.length - 1 - i;
    const startAt = (cards.length - 1 - i) * 0.1;
    activeTl.to(
      card,
      {
        x: deck.x - depth * DECK_OFFSET,
        y: deck.y + depth * DECK_OFFSET,
        rotation: -5 + depth * 1.4,
        scale: 0.94,
        zIndex: cards.length - i,
        boxShadow: '0 10px 22px rgba(26, 23, 20, 0.14)',
        duration: 0.65,
        ease: 'power2.inOut',
      },
      startAt,
    );
  });
}

placeInDeck();

dealBtn.addEventListener('click', () => {
  if (dealt) gatherCards();
  else dealCards();
});

window.addEventListener('resize', () => {
  if (activeTl) activeTl.kill();
  if (dealt) placeDealtImmediate();
  else placeInDeck();
});
