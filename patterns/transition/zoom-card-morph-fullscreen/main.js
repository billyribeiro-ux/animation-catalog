/**
 * Zoom card morph fullscreen transition.
 * A centered preview tile expands smoothly with spring-like easing to fill the entire viewport
 * while its border radius flattens to zero and full-bleed editorial copy rises into view.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.85; // seconds for the card to morph to fullscreen
const CARD_WIDTH = 380; // resting preview tile width in px
const CARD_HEIGHT = 250; // resting preview tile height in px
const CARD_RADIUS = 16; // resting border-radius in px
const EXPAND_EASE = 'back.out(1.08)'; // subtle spring overshoot as it settles fullscreen
const COLLAPSE_EASE = 'power3.inOut';
// ---------------------------------------------------------------------------------------------

const card = document.querySelector('[data-card]');
const fullCopy = document.querySelector('[data-full-copy]');
const trigger = document.querySelector('[data-trigger]');

let expanded = false;
let busy = false;

function toggle() {
  if (busy) return;
  busy = true;
  expanded = !expanded;

  const tl = gsap.timeline({
    onComplete() {
      trigger.textContent = expanded ? 'Collapse to Tile' : 'Expand Card';
      busy = false;
    },
  });

  if (expanded) {
    tl.to(card, {
      top: '50%',
      width: '100vw',
      height: '100vh',
      borderRadius: 0,
      duration: DURATION,
      ease: EXPAND_EASE,
    }, 0).to(fullCopy, {
      opacity: 1,
      y: 0,
      duration: 0.75,
      ease: 'power2.out',
    }, DURATION * 0.45);
  } else {
    tl.to(fullCopy, {
      opacity: 0,
      y: 24,
      duration: 0.35,
      ease: 'power2.in',
    }, 0).to(card, {
      top: '48%',
      width: CARD_WIDTH,
      height: CARD_HEIGHT,
      borderRadius: CARD_RADIUS,
      duration: DURATION,
      ease: COLLAPSE_EASE,
    }, 0.15);
  }
}

trigger.addEventListener('click', toggle);
