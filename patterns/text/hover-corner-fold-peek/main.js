/**
 * Corner fold peek. The plaque's top-right corner is a triangle hinged along its diagonal:
 * hovering folds it down over the word, revealing a sticky-note underside, and the fold keeps
 * deepening while the pointer stays. The notch under the flap is the page showing through
 * where the paper was lifted, and a soft diagonal shadow marks the crease.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FOLD_TIME = 0.85; // seconds for the 180-degree fold
const FOLD_EASE = 'power3.inOut';
const PEEK_HOLD = 64; // px the corner reaches as soon as it is folded
const PEEK_SIZE = 132; // px it deepens to while the pointer stays
const GROW_TIME = 1.0; // seconds of deepening after the fold lands
const UNFOLD_TIME = 0.6; // seconds to flatten back on leave
// ---------------------------------------------------------------------------------------------

const plaque = document.querySelector('[data-plaque]');
const notch = document.querySelector('[data-notch]');
const crease = document.querySelector('[data-crease]');
const corner = document.querySelector('[data-corner]');
const front = corner.querySelector('.face.front');

const state = { theta: 0, size: 0 };
const RAD = Math.PI / 180;

function apply() {
  const s = state.size.toFixed(1) + 'px';
  corner.style.width = s;
  corner.style.height = s;
  notch.style.width = s;
  notch.style.height = s;
  crease.style.width = s;
  crease.style.height = s;
  corner.style.transform = 'rotate3d(1, 1, 0, ' + state.theta.toFixed(2) + 'deg)';
  const lift = Math.sin(state.theta * RAD);
  front.style.filter =
    'drop-shadow(-5px 7px 8px rgba(31, 26, 17, 0.2)) brightness(' + (1 - 0.26 * lift).toFixed(3) + ')';
  crease.style.opacity = (lift * 0.85).toFixed(3);
}

let tl = null;

plaque.addEventListener('pointerenter', () => {
  if (tl) tl.kill();
  tl = gsap.timeline({ onUpdate: apply });
  tl.to(state, { theta: 180, duration: FOLD_TIME, ease: FOLD_EASE }, 0)
    .to(state, { size: PEEK_HOLD, duration: 0.45, ease: 'power1.out' }, 0)
    .to(state, { size: PEEK_SIZE, duration: GROW_TIME, ease: 'power1.inOut' }, 0.45);
});

plaque.addEventListener('pointerleave', () => {
  if (tl) tl.kill();
  tl = gsap.timeline({ onUpdate: apply, onComplete: apply });
  tl.to(state, { theta: 0, size: 0, duration: UNFOLD_TIME, ease: 'power2.in' });
});

apply();
