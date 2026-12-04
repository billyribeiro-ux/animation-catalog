/**
 * Corner peel on hover. The card's top-right corner is cut along a diagonal by a clip-path
 * whose depth lives in a CSS variable; the same variable sizes a triangular flap that reads
 * as the folded-back paper, revealing an accent layer and hint text beneath. The pointer's
 * projection along the fold diagonal sets the depth, so the peel follows the pointer and the
 * corner gathers closed on leave.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FOLD_MIN = 18; // smallest fold, px
const FOLD_MAX = 150; // deepest fold, px
const PROJ_NEAR = 110; // pointer projection that maps to the smallest fold
const PROJ_FAR = 400; // pointer projection that maps to the deepest fold
const FOLLOW = 0.45; // seconds of fold follow smoothing
// ---------------------------------------------------------------------------------------------

const card = document.querySelector('[data-card]');
const hint = document.querySelector('.under-hint');
const clamp = gsap.utils.clamp;
const state = { s: 0 };

function apply() {
  card.style.setProperty('--s', state.s.toFixed(1) + 'px');
  hint.style.opacity = clamp(0, 1, (state.s - 64) / 64).toFixed(2);
}

card.addEventListener('pointerenter', () => {
  gsap.to(card, { y: -8, duration: 0.5, ease: 'power2.out' });
});

card.addEventListener('pointermove', (event) => {
  const r = card.getBoundingClientRect();
  const px = event.clientX - r.left;
  const py = event.clientY - r.top;
  // How far the pointer has pulled the paper along the fold diagonal.
  const proj = (r.width - px + py) / 2;
  const target = clamp(FOLD_MIN, FOLD_MAX, gsap.utils.mapRange(PROJ_NEAR, PROJ_FAR, FOLD_MIN, FOLD_MAX, proj));
  gsap.to(state, { s: target, duration: FOLLOW, ease: 'power2.out', overwrite: 'auto', onUpdate: apply });
});

card.addEventListener('pointerleave', () => {
  gsap.to(card, { y: 0, duration: 0.6, ease: 'power2.out' });
  gsap.to(state, { s: 0, duration: 0.7, ease: 'power3.inOut', overwrite: 'auto', onUpdate: apply });
});
