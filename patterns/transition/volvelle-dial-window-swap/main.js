/**
 * Volvelle dial window swap.
 *
 * A paper wheel is pinned to the sheet on a brass brad; one die-cut circular window is
 * masked out of the disc, over the outgoing printed plate. One click pulls the wheel
 * through a half turn: the window travels down across the seam, fills with the incoming
 * plate, coasts on inertia, overshoots the detent and settles back as the pointer lands.
 * The printed face (tick ring, numerals, needle) rotates with the disc, and a fixed cut
 * ring above the wheel keeps the window edge crisp at its live screen position.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SPIN_AT = 0.5; // seconds after the click when the wheel starts
const PHASE1_SECONDS = 0.6; // seconds of the pulled first half turn
const PHASE2_SECONDS = 0.45; // seconds the inertia coast takes to the detent
const OVERSHOOT_DEG = 7; // degrees past the detent before it settles back
const WINDOW_OFFSET = 120; // px from the brad to the window centre
const WINDOW_RADIUS = 85; // px radius of the die-cut window
// ---------------------------------------------------------------------------------------------

const wheel = document.querySelector('[data-wheel]');
const cutring = document.querySelector('[data-cutring]');
const slot = document.querySelector('[data-slot]');
const headA = document.querySelector('[data-head-a]');
const headB = document.querySelector('[data-head-b]');
const spinBtn = document.querySelector('.spin-btn');
const resetBtn = document.querySelector('.reset-btn');

const CX = 250;
const CY = 250;

// Printed face: tick ring and numerals, generated so they rotate with the disc.
for (let i = 0; i < 60; i++) {
  const major = i % 5 === 0;
  const phi = (i * 6 * Math.PI) / 180;
  const tick = document.createElement('i');
  const outer = 232;
  const inner = major ? 216 : 224;
  tick.className = major ? 'major' : '';
  tick.style.left = CX + Math.sin(phi) * outer + 'px';
  tick.style.top = CY - Math.cos(phi) * outer + 'px';
  tick.style.width = (major ? 3 : 2) + 'px';
  tick.style.height = outer - inner + 'px';
  tick.style.transform = 'translate(-50%, 0) rotate(' + i * 6 + 'deg)';
  tick.style.transformOrigin = '50% 0';
  wheel.appendChild(tick);
}
['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'].forEach((n, i) => {
  const phi = i * 30;
  const rad = (phi * Math.PI) / 180;
  const el = document.createElement('span');
  el.className = 'numeral';
  el.textContent = n;
  el.style.left = CX + Math.sin(rad) * 205 + 'px';
  el.style.top = CY - Math.cos(rad) * 205 + 'px';
  el.style.transform = 'translate(-50%, -50%) rotate(' + phi + 'deg)';
  wheel.appendChild(el);
});

// Keep the cut ring and the brad slot glued to the window's live screen position.
function placeRing() {
  const box = wheel.getBoundingClientRect();
  const cx = box.left + box.width / 2;
  const cy = box.top + box.height / 2;
  const deg = gsap.getProperty(wheel, 'rotation') || 0;
  const rad = (deg * Math.PI) / 180;
  gsap.set(cutring, {
    x: cx - WINDOW_OFFSET * Math.cos(rad),
    y: cy - WINDOW_OFFSET * Math.sin(rad),
  });
  gsap.set(slot, { rotation: deg });
}

let state = 'a';

function runPass() {
  const tl = gsap.timeline({ onUpdate: placeRing, onComplete: () => { state = 'b'; } });
  tl.to(wheel, { rotation: -90, duration: PHASE1_SECONDS, ease: 'power1.in' }, SPIN_AT);
  tl.to(wheel, { rotation: -180, duration: PHASE2_SECONDS, ease: 'power2.out' }, SPIN_AT + PHASE1_SECONDS);
  tl.to(
    wheel,
    { rotation: -180 - OVERSHOOT_DEG, duration: 0.13, ease: 'power1.out' },
    SPIN_AT + PHASE1_SECONDS + PHASE2_SECONDS
  );
  tl.to(
    wheel,
    { rotation: -180, duration: 0.18, ease: 'power1.inOut' },
    SPIN_AT + PHASE1_SECONDS + PHASE2_SECONDS + 0.13
  );
  tl.to(headA, { autoAlpha: 0, y: -14, duration: 0.16, ease: 'power1.in' }, 1.55);
  tl.fromTo(
    headB,
    { autoAlpha: 0, y: 18 },
    { autoAlpha: 1, y: 0, duration: 0.3, ease: 'power2.out', immediateRender: false },
    1.64
  );
}

function runRestore() {
  const tl = gsap.timeline({ onUpdate: placeRing, onComplete: () => { state = 'a'; } });
  tl.to(headB, { autoAlpha: 0, y: 12, duration: 0.24, ease: 'power1.in' }, 0);
  tl.to(wheel, { rotation: 0, duration: 0.7, ease: 'power2.inOut' }, 0.05);
  tl.fromTo(
    headA,
    { autoAlpha: 0, y: -14 },
    { autoAlpha: 1, y: 0, duration: 0.34, ease: 'power2.out', immediateRender: false },
    0.4
  );
}

spinBtn.addEventListener('click', () => {
  if (state === 'a') {
    state = 'spin';
    runPass();
  }
});
resetBtn.addEventListener('click', () => {
  if (state === 'b') {
    state = 'reset';
    runRestore();
  }
});

window.addEventListener('resize', placeRing);
placeRing();
