/**
 * Perspective card deck swap transition.
 *
 * Scales the outgoing full-bleed view down into a tilted 3D card and glides it aside while
 * the incoming tilted 3D card slides into center stage and rises smoothly to full bleed.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SHRINK_DURATION = 0.68; // seconds for outgoing view to pull back into a 3D card
const SLIDE_DURATION = 1.05; // seconds for the two tilted cards to trade places
const RISE_DURATION = 0.82; // seconds for the incoming card to flatten to full bleed
const CARD_SCALE = 0.72; // scale of the cards while gliding across the deck
const TILT_DEG = 20; // Y-axis 3D card tilt in degrees during the swap
const CARD_RADIUS = 24; // corner radius in pixels while in card form
// ---------------------------------------------------------------------------------------------

const cards = [...document.querySelectorAll('[data-card]')];
const button = document.querySelector('[data-transition-btn]');

let activeIndex = 0;
let busy = false;

function parkDeck() {
  const active = cards[activeIndex];
  const waiting = cards[(activeIndex + 1) % cards.length];
  gsap.set(active, {
    zIndex: 4,
    xPercent: 0,
    scale: 1,
    rotateY: 0,
    rotateX: 0,
    borderRadius: 0,
    opacity: 1,
    boxShadow: '0 0 0 rgba(0, 0, 0, 0)',
  });
  gsap.set(waiting, {
    zIndex: 2,
    xPercent: 94,
    scale: CARD_SCALE,
    rotateY: -TILT_DEG,
    rotateX: 5,
    borderRadius: CARD_RADIUS,
    opacity: 0.9,
    boxShadow: '0 36px 80px rgba(0, 0, 0, 0.52)',
  });
}

function runTransition() {
  if (busy) return;
  busy = true;

  const outgoing = cards[activeIndex];
  const nextIndex = (activeIndex + 1) % cards.length;
  const incoming = cards[nextIndex];

  gsap.set(outgoing, { zIndex: 4 });
  gsap.set(incoming, {
    zIndex: 5,
    xPercent: 94,
    scale: CARD_SCALE,
    rotateY: -TILT_DEG,
    rotateX: 5,
    borderRadius: CARD_RADIUS,
    opacity: 0.92,
    boxShadow: '0 36px 80px rgba(0, 0, 0, 0.52)',
  });

  const slideStart = SHRINK_DURATION * 0.65;
  const riseStart = slideStart + SLIDE_DURATION * 0.72;

  const tl = gsap.timeline({
    onComplete() {
      activeIndex = nextIndex;
      parkDeck();
      button.textContent =
        activeIndex === 0 ? 'Swap Deck · Residence 02' : 'Swap Deck · Residence 01';
      busy = false;
    },
  });

  // 1. Outgoing view pulls back into a rounded, tilted 3D card.
  tl.to(
    outgoing,
    {
      scale: CARD_SCALE,
      rotateY: TILT_DEG,
      rotateX: 4,
      borderRadius: CARD_RADIUS,
      boxShadow: '0 36px 80px rgba(0, 0, 0, 0.52)',
      duration: SHRINK_DURATION,
      ease: 'power2.inOut',
    },
    0
  )
    // 2. Outgoing card glides aside left while incoming card slides into center.
    .to(
      outgoing,
      {
        xPercent: -96,
        rotateY: TILT_DEG + 8,
        opacity: 0.35,
        duration: SLIDE_DURATION,
        ease: 'power2.inOut',
      },
      slideStart
    )
    .to(
      incoming,
      {
        xPercent: 0,
        rotateY: -TILT_DEG * 0.35,
        scale: CARD_SCALE + 0.06,
        opacity: 1,
        duration: SLIDE_DURATION,
        ease: 'power2.inOut',
      },
      slideStart
    )
    // 3. Incoming card rises and flattens cleanly to full bleed.
    .to(
      incoming,
      {
        scale: 1,
        rotateY: 0,
        rotateX: 0,
        borderRadius: 0,
        boxShadow: '0 0 0 rgba(0, 0, 0, 0)',
        duration: RISE_DURATION,
        ease: 'power3.out',
      },
      riseStart
    );
}

parkDeck();
button.addEventListener('click', runTransition);
