/**
 * Badge bump: adding to the bag raises the count at once, then the badge swells, springs back
 * with an elastic settle and sends out a pulse ring. The bag icon joins in with a small spring.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SWELL = 0.14; // seconds the badge takes to swell
const BUMP = 1.5; // scale the badge swells to
const SETTLE = 0.9; // seconds the badge takes to spring back
const SETTLE_EASE = 'elastic.out(1, 0.4)'; // spring curve of the settle
const RING = 0.6; // seconds for the pulse ring to expand and fade
const RING_SCALE = 2.6; // scale the ring expands to
const ICON = 0.5; // seconds the bag icon takes to spring back
const LABEL = 0.3; // seconds for the button label to swap
const ADDED_FOR = 1.6; // seconds the button stays in its added state
// ---------------------------------------------------------------------------------------------

if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) gsap.globalTimeline.timeScale(100);

const add = document.querySelector('[data-add]');
const bag = document.querySelector('[data-bag]');
const icon = document.querySelector('[data-bag-icon]');
const badge = document.querySelector('[data-badge]');
const ring = document.querySelector('[data-ring]');
const stack = document.querySelector('[data-stack]');
let count = 1;
let resetTimer = null;

function restoreLabel() {
  add.classList.remove('is-added');
  gsap.to(stack, { yPercent: 0, duration: LABEL, ease: 'power3.out' });
}

add.addEventListener('click', () => {
  count += 1;
  badge.textContent = count;
  bag.setAttribute('aria-label', `Bag, ${count} items`);

  // The bump: swell, then spring back. The ring and the icon echo it.
  gsap.killTweensOf([badge, ring, icon]);
  gsap
    .timeline()
    .to(badge, { scale: BUMP, duration: SWELL, ease: 'power2.out' })
    .to(badge, { scale: 1, duration: SETTLE, ease: SETTLE_EASE });
  gsap.fromTo(ring, { scale: 1, autoAlpha: 0.75 }, { scale: RING_SCALE, autoAlpha: 0, duration: RING, ease: 'power2.out' });
  gsap.fromTo(icon, { scale: 1.28 }, { scale: 1, duration: ICON, ease: SETTLE_EASE });

  // The button confirms the add for a moment, then offers itself again.
  add.classList.add('is-added');
  gsap.to(stack, { yPercent: -50, duration: LABEL, ease: 'power3.out' });
  resetTimer?.kill();
  resetTimer = gsap.delayedCall(ADDED_FOR, restoreLabel);
});
