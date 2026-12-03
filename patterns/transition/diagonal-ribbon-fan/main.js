/**
 * Diagonal ribbon fan transition.
 *
 * Six angled geometric ribbons span the rotated diagonal container and fan across the
 * viewport from bottom-left to top-right in a staggered cascade, masking the view swap
 * before sweeping clear to unveil the incoming exhibition page.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const RIBBON_COUNT = 6; // number of angled geometric ribbons
const ANGLE_DEG = -30; // rotation of the ribbon fan axis
const SWEEP_IN = 0.56; // seconds for a ribbon to enter from bottom-left
const SWEEP_OUT = 0.58; // seconds for a ribbon to exit toward top-right
const STAGGER = 0.075; // seconds between consecutive ribbons
const PALETTE = ['#141416', '#d63628', '#f2b830', '#1e2c44', '#e8dfd0', '#242936'];
const EASE = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const fanWrap = document.querySelector('[data-fan]');
const views = [...document.querySelectorAll('[data-view]')];
const trigger = document.querySelector('[data-trigger]');
const triggerLabel = document.querySelector('[data-trigger-label]');

fanWrap.style.gridTemplateRows = `repeat(${RIBBON_COUNT}, 1fr)`;
fanWrap.style.transform = `translate(-50%, -50%) rotate(${ANGLE_DEG}deg)`;

const ribbons = Array.from({ length: RIBBON_COUNT }, (_, i) => {
  const el = document.createElement('div');
  el.className = 'ribbon';
  el.style.background = PALETTE[i % PALETTE.length];
  fanWrap.appendChild(el);
  return el;
});

// Position all ribbons off the bottom-left edge along the rotated horizontal axis.
gsap.set(ribbons, { xPercent: -102 });

let activeIndex = 0;
let busy = false;

function runTransition() {
  if (busy) return;
  busy = true;

  const nextIndex = (activeIndex + 1) % views.length;
  const currentView = views[activeIndex];
  const nextView = views[nextIndex];

  gsap.set(ribbons, { xPercent: -102 });

  const swapAt = SWEEP_IN + STAGGER * (RIBBON_COUNT - 1) - 0.04;
  const exitAt = swapAt + 0.06;

  const tl = gsap.timeline({
    onComplete() {
      activeIndex = nextIndex;
      triggerLabel.textContent = activeIndex === 0 ? 'Next Exhibition' : 'Previous Exhibition';
      busy = false;
    },
  });

  // Fan ribbons across from bottom-left toward top-right (bottom-most ribbon leads).
  tl.to(ribbons, {
    xPercent: 0,
    duration: SWEEP_IN,
    ease: EASE,
    stagger: { each: STAGGER, from: 'end' },
  }, 0);

  // Swap underlying views at peak coverage.
  tl.add(() => {
    currentView.classList.remove('is-active');
    nextView.classList.add('is-active');
  }, swapAt);

  // Continue sweeping ribbons out toward top-right to unveil the incoming scene.
  tl.to(ribbons, {
    xPercent: 102,
    duration: SWEEP_OUT,
    ease: EASE,
    stagger: { each: STAGGER, from: 'end' },
  }, exitAt);
}

trigger.addEventListener('click', runTransition);
