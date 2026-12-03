/**
 * Two-step opposing 45-degree diagonal curtain transition. A rotated axis holds two full-bleed
 * diagonal curtains that sweep past center in opposite directions in sequence: the first covers
 * the outgoing view from top-left while the second enters from bottom-right and clears to reveal
 * the incoming scene.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const LEAF_ONE_IN = 1.0; // seconds for the first 45° curtain to sweep to center
const LEAF_ONE_OUT = 0.95; // seconds for the first curtain to exit past bottom-right
const LEAF_TWO_START = 0.42; // seconds after click when the opposing curtain enters
const LEAF_TWO_CROSS = 1.85; // seconds for the opposing curtain to sweep fully across
const EASE = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const views = [...document.querySelectorAll('[data-view]')];
const leafOne = document.querySelector('[data-leaf-one]');
const leafTwo = document.querySelector('[data-leaf-two]');
const trigger = document.querySelector('[data-trigger]');
const labelEl = document.querySelector('[data-label]');

const LABELS = ['Advance to Study 02', 'Return to Study 01'];

let current = 0;
let busy = false;

function resetLeaves() {
  gsap.set(leafOne, { xPercent: -102 });
  gsap.set(leafTwo, { xPercent: 102 });
}

function sweep() {
  if (busy) return;
  busy = true;
  const next = (current + 1) % views.length;
  resetLeaves();

  const tl = gsap.timeline({
    onComplete() {
      current = next;
      resetLeaves();
      busy = false;
    },
  });

  // Step 1: First diagonal curtain sweeps from top-left across center toward bottom-right
  tl.to(leafOne, { xPercent: 0, duration: LEAF_ONE_IN, ease: 'power2.in' }, 0);
  tl.call(
    () => {
      views[current].classList.remove('is-current');
      views[next].classList.add('is-current');
      labelEl.textContent = LABELS[next];
    },
    [],
    LEAF_ONE_IN,
  );
  tl.to(leafOne, { xPercent: 102, duration: LEAF_ONE_OUT, ease: 'power2.out' }, LEAF_ONE_IN + 0.08);

  // Step 2: Opposing 45-degree curtain sweeps in reverse from bottom-right past center to top-left
  tl.to(leafTwo, { xPercent: -102, duration: LEAF_TWO_CROSS, ease: EASE }, LEAF_TWO_START);
}

resetLeaves();
trigger.addEventListener('click', sweep);
