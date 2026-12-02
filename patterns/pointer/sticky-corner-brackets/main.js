/**
 * Sticky Corner Brackets.
 *
 * Four independent L-shaped targeting brackets snap smoothly from card to card across a
 * 2×2 instrument grid as the pointer moves, settling tightly around the active card's corners
 * with a subtle magnetic pull toward the pointer.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SNAP_DURATION = 0.42; // seconds for brackets to glide to a new card
const SNAP_EASE = 'expo.out'; // crisp mechanical lock-on curve
const BRACKET_SIZE = 28; // px width and height of each L bracket
const BRACKET_OUTSET = 7; // px the brackets sit outside the card border
const MAGNETIC_PULL = 5; // subtle px pull toward the pointer inside the active card
const INITIAL_INDEX = 3; // resting card locked before pointer interaction
// ---------------------------------------------------------------------------------------------

const grid = document.querySelector('[data-grid]');
const cards = [...document.querySelectorAll('[data-card]')];
const statusEl = document.querySelector('[data-status]');
const frameEl = document.querySelector('[data-frame]');
const corners = {
  tl: document.querySelector('[data-corner="tl"]'),
  tr: document.querySelector('[data-corner="tr"]'),
  bl: document.querySelector('[data-corner="bl"]'),
  br: document.querySelector('[data-corner="br"]'),
};

let activeCard = cards[INITIAL_INDEX];

function measureCard(card) {
  return {
    left: card.offsetLeft - BRACKET_OUTSET,
    top: card.offsetTop - BRACKET_OUTSET,
    width: card.offsetWidth + BRACKET_OUTSET * 2,
    height: card.offsetHeight + BRACKET_OUTSET * 2,
  };
}

function positionBrackets(card, immediate = false, pullX = 0, pullY = 0) {
  const box = measureCard(card);
  const x0 = box.left + pullX;
  const y0 = box.top + pullY;
  const x1 = x0 + box.width - BRACKET_SIZE;
  const y1 = y0 + box.height - BRACKET_SIZE;

  const opts = immediate
    ? { duration: 0 }
    : { duration: SNAP_DURATION, ease: SNAP_EASE, overwrite: 'auto' };

  const setter = immediate ? gsap.set : gsap.to;
  setter(frameEl, { x: x0, y: y0, width: box.width, height: box.height, ...opts });
  setter(corners.tl, { x: x0, y: y0, ...opts });
  setter(corners.tr, { x: x1, y: y0, ...opts });
  setter(corners.bl, { x: x0, y: y1, ...opts });
  setter(corners.br, { x: x1, y: y1, ...opts });
}

function lockCard(card, pullX = 0, pullY = 0) {
  if (card !== activeCard) {
    cards.forEach((c) => c.classList.toggle('is-active', c === card));
    activeCard = card;
    statusEl.textContent = `LOCK · ${card.dataset.label}`;
  }
  positionBrackets(card, false, pullX, pullY);
}

function pickCardAt(clientX, clientY) {
  const gridRect = grid.getBoundingClientRect();
  const px = clientX - gridRect.left;
  const py = clientY - gridRect.top;

  let best = null;
  let bestDist = Infinity;
  for (const card of cards) {
    const left = card.offsetLeft;
    const top = card.offsetTop;
    const right = left + card.offsetWidth;
    const bottom = top + card.offsetHeight;
    if (px >= left && px <= right && py >= top && py <= bottom) {
      return { card, px, py };
    }
    const cx = left + card.offsetWidth * 0.5;
    const cy = top + card.offsetHeight * 0.5;
    const d = Math.hypot(px - cx, py - cy);
    if (d < bestDist) {
      bestDist = d;
      best = card;
    }
  }
  return { card: best || activeCard, px, py };
}

function handlePointer(event) {
  const { card, px, py } = pickCardAt(event.clientX, event.clientY);
  const cx = card.offsetLeft + card.offsetWidth * 0.5;
  const cy = card.offsetTop + card.offsetHeight * 0.5;
  const nx = Math.max(-1, Math.min(1, (px - cx) / (card.offsetWidth * 0.5)));
  const ny = Math.max(-1, Math.min(1, (py - cy) / (card.offsetHeight * 0.5)));
  lockCard(card, nx * MAGNETIC_PULL, ny * MAGNETIC_PULL);
}

grid.addEventListener('pointermove', handlePointer);
grid.addEventListener('pointerenter', handlePointer);
grid.addEventListener('pointerleave', () => positionBrackets(activeCard, false, 0, 0));

new ResizeObserver(() => positionBrackets(activeCard, true)).observe(grid);
positionBrackets(activeCard, true);
