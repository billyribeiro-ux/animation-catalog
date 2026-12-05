/**
 * Circular ring ripple wipe transition.
 * Two concentric CSS clip-path circles expand outward from the viewport center with a staggered
 * lag so a vivid colored ring travels between the outgoing and incoming scenes.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 0.95; // seconds for the circular mask to cross the half-diagonal
const RING_LAG = 0.2; // seconds the inner scene trails behind the colored ring
const EASE = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const ring = document.querySelector('[data-ring]');
const viewB = document.querySelector('[data-view-b]');
const trigger = document.querySelector('[data-trigger]');

let revealed = false;
let busy = false;
const state = { outer: 0, inner: 0 };

function maxRadius() {
  return Math.hypot(window.innerWidth / 2, window.innerHeight / 2) * 1.04;
}

function applyClips() {
  ring.style.clipPath = `circle(${state.outer.toFixed(1)}px at 50% 50%)`;
  viewB.style.clipPath = `circle(${state.inner.toFixed(1)}px at 50% 50%)`;
}

function toggle() {
  if (busy) return;
  busy = true;
  revealed = !revealed;

  const r = maxRadius();
  const tl = gsap.timeline({
    onUpdate: applyClips,
    onComplete() {
      trigger.textContent = revealed ? 'Reverse Ripple' : 'Expand Ripple';
      busy = false;
    },
  });

  if (revealed) {
    tl.to(state, { outer: r, duration: DURATION, ease: EASE }, 0)
      .to(state, { inner: r, duration: DURATION, ease: EASE }, RING_LAG);
  } else {
    tl.to(state, { inner: 0, duration: DURATION, ease: EASE }, 0)
      .to(state, { outer: 0, duration: DURATION, ease: EASE }, RING_LAG);
  }
}

window.addEventListener('resize', () => {
  if (!busy && revealed) {
    const r = maxRadius();
    state.outer = r;
    state.inner = r;
    applyClips();
  }
});

trigger.addEventListener('click', toggle);
