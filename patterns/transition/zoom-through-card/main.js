/**
 * Zoom through card.
 *
 * Uses GSAP Flip to capture a centered preview card's exact bounding box, then smoothly expands it
 * across the entire viewport to become the full-bleed project detail header while fading out the
 * surrounding index chrome and revealing case-study specifications.
 */
import gsap from 'gsap';
import { Flip } from 'gsap/Flip';

gsap.registerPlugin(Flip);

// --- Tunables ---------------------------------------------------------------------------------
const FLIP_DURATION = 2.15; // seconds for the card to expand into the full-viewport header
const SPEC_DELAY = 1.35; // seconds after click before detail metadata fades into place
const EASE = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const chrome = document.querySelector('[data-chrome]');
const card = document.querySelector('[data-card]');
const specs = document.querySelector('[data-specs]');
const trigger = document.querySelector('[data-trigger]');
const label = document.querySelector('[data-label]');

let expanded = false;
let busy = false;

function toggleCard() {
  if (busy) return;
  busy = true;

  const state = Flip.getState(card, { props: 'borderRadius' });
  expanded = !expanded;
  stage.classList.toggle('is-expanded', expanded);
  label.textContent = expanded ? '← Back to Index' : 'Open Detail →';

  if (expanded) {
    gsap.to(chrome, { opacity: 0, scale: 0.96, duration: 0.65, ease: 'power2.out' });
    gsap.fromTo(
      specs,
      { opacity: 0, y: 18 },
      { opacity: 1, y: 0, duration: 0.65, delay: SPEC_DELAY, ease: 'power3.out' },
    );
  } else {
    gsap.to(specs, { opacity: 0, y: 12, duration: 0.3, ease: 'power2.in' });
    gsap.to(chrome, { opacity: 1, scale: 1, duration: 0.75, delay: 0.65, ease: 'power2.out' });
  }

  Flip.from(state, {
    duration: FLIP_DURATION,
    ease: EASE,
    absolute: true,
    onComplete() {
      busy = false;
    },
  });
}

trigger.addEventListener('click', toggleCard);
