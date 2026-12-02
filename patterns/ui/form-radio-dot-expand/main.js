/**
 * Radio dot expansion: selecting an option collapses the previous dot, blooms the new
 * radio dot from scale 0 with an elastic overshoot, emits a concentric ripple ring,
 * draws the card accent bar, and rolls the order total smoothly to the new amount.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const BASE_SUBTOTAL = 140; // order subtotal before shipping
const DOT_EXPAND_DURATION = 1.1; // seconds for the radio dot elastic expansion
const DOT_EASE = 'elastic.out(1.05, 0.48)'; // springy bloom curve on selection
const RIPPLE_DURATION = 1.25; // seconds for the outer concentric ring pulse
const RIPPLE_SCALE = 2.35; // final scale of the expanding ripple ring
const TOTAL_ROLL_DURATION = 1.35; // seconds for the summary total to roll to the new amount
// ---------------------------------------------------------------------------------------------

const cards = [...document.querySelectorAll('[data-radio-option]')];
const shippingNameEl = document.querySelector('[data-shipping-name]');
const shippingFeeEl = document.querySelector('[data-shipping-fee]');
const totalEl = document.querySelector('[data-order-total]');
const etaEl = document.querySelector('[data-eta-note]');

const ledger = { total: BASE_SUBTOTAL };
let selectedCard = cards[0];

// Set the initial resting visual state for the first card.
gsap.set(selectedCard.querySelector('[data-dot]'), { scale: 1 });
gsap.set(selectedCard.querySelector('[data-accent]'), { scaleY: 1 });

function selectOption(nextCard) {
  if (nextCard === selectedCard) return;

  const prevCard = selectedCard;
  selectedCard = nextCard;

  const prevDot = prevCard.querySelector('[data-dot]');
  const prevAccent = prevCard.querySelector('[data-accent]');
  const nextDot = nextCard.querySelector('[data-dot]');
  const nextRipple = nextCard.querySelector('[data-ripple]');
  const nextAccent = nextCard.querySelector('[data-accent]');

  prevCard.classList.remove('is-selected');
  prevCard.setAttribute('aria-checked', 'false');
  nextCard.classList.add('is-selected');
  nextCard.setAttribute('aria-checked', 'true');

  const fee = Number(nextCard.dataset.fee);
  const nextTotal = BASE_SUBTOTAL + fee;

  const tl = gsap.timeline();

  // Collapse the outgoing radio dot and card edge bar.
  tl.to(prevDot, { scale: 0, duration: 0.38, ease: 'power3.in', overwrite: true }, 0);
  tl.to(prevAccent, { scaleY: 0, duration: 0.45, ease: 'power2.inOut', overwrite: true }, 0);

  // Expand the incoming radio dot from zero with elastic overshoot.
  tl.fromTo(
    nextDot,
    { scale: 0 },
    { scale: 1, duration: DOT_EXPAND_DURATION, ease: DOT_EASE, overwrite: true },
    0.12
  );

  // Emit a concentric ripple ring around the newly selected radio circle.
  tl.fromTo(
    nextRipple,
    { scale: 0.85, opacity: 0.9 },
    { scale: RIPPLE_SCALE, opacity: 0, duration: RIPPLE_DURATION, ease: 'power2.out', overwrite: true },
    0.1
  );

  // Draw the accent bar down the left edge of the selected card.
  tl.fromTo(
    nextAccent,
    { scaleY: 0 },
    { scaleY: 1, duration: 1.15, ease: 'power3.out', overwrite: true },
    0.15
  );

  // Roll the summary total and crossfade the delivery details.
  shippingNameEl.textContent = nextCard.dataset.label;
  shippingFeeEl.textContent = `$${fee.toFixed(2)}`;
  etaEl.textContent = nextCard.dataset.eta;

  tl.fromTo(
    etaEl,
    { y: 8, opacity: 0.2 },
    { y: 0, opacity: 1, duration: 0.8, ease: 'power2.out', overwrite: true },
    0.35
  );

  tl.to(
    ledger,
    {
      total: nextTotal,
      duration: TOTAL_ROLL_DURATION,
      ease: 'power2.out',
      overwrite: true,
      onUpdate() {
        totalEl.textContent = `$${ledger.total.toFixed(2)}`;
      },
    },
    0.15
  );
}

cards.forEach((card) => {
  card.addEventListener('click', () => selectOption(card));
});
