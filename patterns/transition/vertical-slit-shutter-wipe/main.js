/**
 * Vertical slit shutter wipe transition.
 * Ten vertical columns unmask their slice of the incoming scene via staggered clip-path inset
 * animations sweeping left-to-right across the viewport.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SLIT_COUNT = 10;
const SLIT_DURATION = 1.05; // seconds for a single slit to widen from 0% to 100%
const STAGGER = 0.095; // seconds between successive slits left-to-right
const EASE = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const container = document.querySelector('[data-slits]');
const copyA = document.querySelector('[data-copy-a]');
const copyB = document.querySelector('[data-copy-b]');
const trigger = document.querySelector('[data-trigger]');

const fills = [];
for (let i = 0; i < SLIT_COUNT; i++) {
  const slit = document.createElement('div');
  slit.className = 'slit';
  const fill = document.createElement('div');
  fill.className = 'slit-fill';
  fill.style.backgroundPosition = `${(i / (SLIT_COUNT - 1)) * 100}% 50%`;
  slit.appendChild(fill);
  container.appendChild(slit);
  fills.push(fill);
}

let open = false;
let busy = false;

function toggle() {
  if (busy) return;
  busy = true;
  open = !open;

  const total = SLIT_DURATION + (SLIT_COUNT - 1) * STAGGER;
  const tl = gsap.timeline({
    onComplete() {
      trigger.textContent = open ? 'Close Vertical Slits' : 'Open Vertical Slits';
      busy = false;
    },
  });

  tl.to(fills, {
    clipPath: open ? 'inset(0 0% 0 0)' : 'inset(0 100% 0 0)',
    duration: SLIT_DURATION,
    stagger: STAGGER,
    ease: EASE,
  }, 0)
    .to(copyA, { opacity: open ? 0 : 1, duration: 0.45, ease: 'power2.out' }, open ? total * 0.25 : total * 0.5)
    .to(copyB, { opacity: open ? 1 : 0, duration: 0.45, ease: 'power2.out' }, open ? total * 0.5 : total * 0.25);
}

trigger.addEventListener('click', toggle);
