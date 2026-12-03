/**
 * Hover blur focus cards.
 * Hovering any of the four editorial cards lifts, scales, and sharpens it while smoothly
 * blurring, dimming, and receding the other three cards in the row.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const LIFT_Y = -18; // upward lift in px for the focused card
const FOCUS_SCALE = 1.04; // scale for the focused card
const SIBLING_SCALE = 0.955; // receding scale for sibling cards
const SIBLING_BLUR = 5.5; // Gaussian blur in px applied to siblings
const SIBLING_OPACITY = 0.42; // dimmed opacity for sibling cards
const DURATION = 0.42; // transition duration in seconds
// ---------------------------------------------------------------------------------------------

const grid = document.querySelector('[data-grid]');
const cards = [...document.querySelectorAll('[data-card]')];
let activeIndex = -1;

function focusCard(index) {
  if (index === activeIndex) return;
  activeIndex = index;

  cards.forEach((card, i) => {
    const img = card.querySelector('[data-img]');
    const isFocused = i === index;
    card.classList.toggle('is-focused', isFocused);

    gsap.to(card, {
      y: isFocused ? LIFT_Y : 4,
      scale: isFocused ? FOCUS_SCALE : SIBLING_SCALE,
      opacity: isFocused ? 1 : SIBLING_OPACITY,
      filter: isFocused ? 'blur(0px)' : `blur(${SIBLING_BLUR}px)`,
      zIndex: isFocused ? 5 : 1,
      duration: DURATION,
      ease: 'power3.out',
      overwrite: 'auto',
    });

    gsap.to(img, {
      scale: isFocused ? 1.08 : 1,
      duration: DURATION * 1.2,
      ease: 'power3.out',
      overwrite: 'auto',
    });
  });
}

function resetCards() {
  activeIndex = -1;
  cards.forEach((card) => {
    const img = card.querySelector('[data-img]');
    card.classList.remove('is-focused');
    gsap.to(card, {
      y: 0,
      scale: 1,
      opacity: 1,
      filter: 'blur(0px)',
      zIndex: 1,
      duration: DURATION,
      ease: 'power3.out',
      overwrite: 'auto',
    });
    gsap.to(img, {
      scale: 1,
      duration: DURATION,
      ease: 'power3.out',
      overwrite: 'auto',
    });
  });
}

// Resolve hovered column cleanly across the full row width so moving across narrow gutters never flickers.
grid.addEventListener('pointermove', (event) => {
  const rect = grid.getBoundingClientRect();
  const ratio = (event.clientX - rect.left) / Math.max(1, rect.width);
  const index = Math.max(0, Math.min(cards.length - 1, Math.floor(ratio * cards.length)));
  focusCard(index);
});

grid.addEventListener('pointerleave', resetCards);
