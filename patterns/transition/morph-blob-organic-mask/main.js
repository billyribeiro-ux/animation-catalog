/**
 * Morph blob organic mask transition.
 *
 * The incoming view sits above the current view and is revealed through a 48-vertex harmonic
 * polygon clip-path that billows and morphs organically as it expands from the center to cover
 * the entire viewport.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2.0; // seconds for the organic blob mask to expand across the viewport
const POINTS = 48; // vertices around the organic blob perimeter
const WOBBLE = 0.24; // radial organic distortion amplitude while mid-flight
const EASE = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const views = gsap.utils.toArray('[data-view]');
const trigger = document.querySelector('[data-trigger]');

let current = 0;
let busy = false;

function buildBlobPolygon(progress, phase) {
  // Radius in viewport percentage: 0% -> 145% covers corners even with wobble
  const baseRadius = progress * 145;
  // Wobble peaks in the middle of the transition and settles cleanly at 0 and 1
  const env = Math.sin(progress * Math.PI);
  const pts = [];

  for (let i = 0; i < POINTS; i++) {
    const angle = (i / POINTS) * Math.PI * 2;
    const wave =
      Math.sin(angle * 3 + phase) * 0.55 +
      Math.cos(angle * 5 - phase * 1.4) * 0.3 +
      Math.sin(angle * 2 + phase * 0.7) * 0.15;
    const r = Math.max(0, baseRadius * (1 + wave * WOBBLE * env));
    const x = 50 + Math.cos(angle) * r;
    const y = 50 + Math.sin(angle) * r * 1.15;
    pts.push(`${x.toFixed(2)}% ${y.toFixed(2)}%`);
  }
  return `polygon(${pts.join(', ')})`;
}

function transitionToNext() {
  if (busy) return;
  busy = true;
  const next = (current + 1) % views.length;
  const incoming = views[next];
  const outgoing = views[current];

  outgoing.style.zIndex = '1';
  incoming.style.zIndex = '2';

  const state = { p: 0, phase: 0.4 };
  incoming.style.clipPath = buildBlobPolygon(0, state.phase);

  gsap.to(state, {
    p: 1,
    phase: 3.6,
    duration: DURATION,
    ease: EASE,
    onUpdate() {
      incoming.style.clipPath = buildBlobPolygon(state.p, state.phase);
    },
    onComplete() {
      incoming.style.clipPath = 'none';
      current = next;
      trigger.classList.toggle('is-light', current === 1);
      busy = false;
    },
  });
}

trigger.addEventListener('click', transitionToNext);
