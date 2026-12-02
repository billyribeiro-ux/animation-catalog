/**
 * Cart bounce: clicking Add to Bag squashes and springs the cart icon upward with an
 * expanding pulse ring, rolls the badge count upward with an elastic pop, floats a "+1"
 * indicator, and reveals a live bag summary chip.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const UNIT_PRICE = 94; // dollar price added per click
const JUMP_HEIGHT = -18; // pixels the cart icon lifts at peak bounce
const JUMP_TILT = -18; // degrees the cart tilts during the jump
const BADGE_POP_SCALE = 1.75; // peak scale of the count badge during increment
const SETTLE_EASE = 'elastic.out(1.2, 0.36)'; // damped spring curve on landing
const CHOREO_SCALE = 1.0; // overall time multiplier for the bounce sequence
// ---------------------------------------------------------------------------------------------

const addBtn = document.querySelector('[data-add]');
const resetBtn = document.querySelector('[data-reset]');
const cartPill = document.querySelector('[data-cart-pill]');
const cartIcon = document.querySelector('[data-cart-icon]');
const badge = document.querySelector('[data-badge]');
const badgeDigit = document.querySelector('[data-badge-digit]');
const pulse = document.querySelector('[data-pulse]');
const plusOne = document.querySelector('[data-plus-one]');
const subtotalEl = document.querySelector('[data-subtotal]');
const bagDrawer = document.querySelector('[data-bag-drawer]');
const drawerMeta = document.querySelector('[data-drawer-meta]');

let count = 0;
let activeTl = null;

function bounceCart() {
  const nextCount = count + 1;
  count = nextCount;
  const total = count * UNIT_PRICE;

  if (activeTl) activeTl.kill();
  const tl = gsap.timeline({ timeScale: 1 / CHOREO_SCALE });
  activeTl = tl;

  // Button press feedback.
  tl.fromTo(addBtn, { scale: 0.96 }, { scale: 1, duration: 0.45, ease: 'back.out(2)' }, 0);

  // Stage 1: anticipation squash on the cart icon and pill.
  tl.to(cartIcon, { scaleX: 1.26, scaleY: 0.74, y: 6, rotation: 8, duration: 0.24, ease: 'power2.in' }, 0);
  tl.to(cartPill, { scale: 0.95, duration: 0.24, ease: 'power2.in' }, 0);

  // Stage 2: expressive upward jump + radial ring burst + "+1" chip cresting around 0.8s.
  tl.to(
    cartIcon,
    { scaleX: 0.9, scaleY: 1.28, y: JUMP_HEIGHT, rotation: JUMP_TILT, duration: 0.56, ease: 'power2.out' },
    0.24
  );
  tl.to(
    cartPill,
    { scale: 1.12, borderColor: '#e64928', backgroundColor: '#fff4f1', duration: 0.52, ease: 'power2.out' },
    0.24
  );
  tl.fromTo(
    pulse,
    { scale: 0.92, opacity: 0.95 },
    { scale: 1.48, opacity: 0, duration: 1.15, ease: 'power2.out' },
    0.28
  );
  tl.fromTo(
    plusOne,
    { x: 14, y: 4, scale: 0.65, opacity: 0 },
    { x: -10, y: -12, scale: 1.1, opacity: 1, duration: 0.55, ease: 'back.out(2.2)' },
    0.32
  );
  tl.to(plusOne, { x: -16, y: -22, opacity: 0, duration: 0.42, ease: 'power2.in' }, 1.05);

  // Stage 3: badge pops while the digit rolls out and the incremented count rolls in.
  tl.to(badge, { scale: BADGE_POP_SCALE, duration: 0.42, ease: 'power2.out' }, 0.3);
  tl.to(
    badgeDigit,
    {
      yPercent: -120,
      opacity: 0,
      duration: 0.2,
      ease: 'power2.in',
      onComplete() {
        badgeDigit.textContent = String(nextCount);
        subtotalEl.textContent = `$${total}`;
        drawerMeta.textContent = `Qty ${nextCount} · $${total}`;
      },
    },
    0.32
  );
  tl.fromTo(
    badgeDigit,
    { yPercent: 120, opacity: 0 },
    { yPercent: 0, opacity: 1, duration: 0.38, ease: 'back.out(2.2)' },
    0.52
  );

  // Stage 4: elastic bounce settle on icon, pill and badge, plus bag summary reveal.
  tl.to(
    cartIcon,
    { scaleX: 1, scaleY: 1, y: 0, rotation: 0, duration: 1.05, ease: SETTLE_EASE },
    0.88
  );
  tl.to(
    cartPill,
    { scale: 1, borderColor: '#161513', backgroundColor: '#ffffff', duration: 0.85, ease: 'elastic.out(1, 0.5)' },
    0.92
  );
  tl.to(badge, { scale: 1, duration: 0.9, ease: SETTLE_EASE }, 0.92);

  tl.fromTo(
    bagDrawer,
    { autoAlpha: 0, y: -10, scale: 0.96 },
    { autoAlpha: 1, y: 0, scale: 1, duration: 0.52, ease: 'power3.out' },
    1.15
  );
}

function resetBag() {
  if (activeTl) activeTl.kill();
  count = 0;
  badgeDigit.textContent = '0';
  subtotalEl.textContent = '$0';
  gsap.set([cartIcon, cartPill, badge, badgeDigit], { clearProps: 'all' });
  gsap.set([pulse, plusOne], { opacity: 0 });
  gsap.to(bagDrawer, { autoAlpha: 0, y: -8, duration: 0.25 });
}

addBtn.addEventListener('click', bounceCart);
resetBtn.addEventListener('click', resetBag);
