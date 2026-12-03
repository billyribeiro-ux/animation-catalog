/**
 * Diagonal blinds close-open transition.
 * Twelve 45-degree matte slats scale closed to black, swap the underlying views at full coverage,
 * and scale back open along the same diagonal axis.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SLAT_COUNT = 12;
const HALF_DURATION = 0.62; // seconds for slats to close (and again to open)
const STAGGER = 0.025; // seconds between adjacent slats
const HOLD = 0.05; // brief pause at full black before reopening
const EASE_CLOSE = 'power2.inOut';
const EASE_OPEN = 'power2.out';
// ---------------------------------------------------------------------------------------------

const container = document.querySelector('[data-blinds]');
const views = [...document.querySelectorAll('[data-view]')];
const trigger = document.querySelector('[data-trigger]');

const slats = [];
for (let i = 0; i < SLAT_COUNT; i++) {
  const slat = document.createElement('div');
  slat.className = 'slat';
  container.appendChild(slat);
  slats.push(slat);
}

let active = 0;
let busy = false;

function swap() {
  if (busy) return;
  busy = true;

  const next = (active + 1) % views.length;
  const closeEnd = HALF_DURATION + (SLAT_COUNT - 1) * STAGGER;

  const tl = gsap.timeline({
    onComplete() {
      active = next;
      trigger.textContent = active === 0 ? 'Close & Swap Blinds' : 'Return via Blinds';
      busy = false;
    },
  });

  tl.to(slats, {
    scaleX: 1.04,
    duration: HALF_DURATION,
    stagger: STAGGER,
    ease: EASE_CLOSE,
  }, 0)
    .add(() => {
      views[active].style.zIndex = '1';
      views[next].style.zIndex = '2';
    }, closeEnd)
    .to(slats, {
      scaleX: 0,
      duration: HALF_DURATION,
      stagger: STAGGER,
      ease: EASE_OPEN,
    }, closeEnd + HOLD);
}

trigger.addEventListener('click', swap);
