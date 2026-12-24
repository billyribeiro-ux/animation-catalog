/**
 * Same-document view transition driven by named headline words.
 *
 * Every word of the hero headline (and each quarter of the hero picture) carries a
 * view-transition-name. Pressing "See work" swaps to the work index inside
 * document.startTransition — the DOM changes in one step, and the browser flies each
 * named old/new pair across the two layouts itself. All the motion tuning lives in CSS:
 * --FLIGHT slows every group to 1.7 s (the default is 0.25 s) and each image pair gets a
 * slight rotation that settles to zero as the word lands on its card title.
 */

// --- Tunables (mirrored as CSS custom properties) ---------------------------------------------
// --FLIGHT  seconds one view-transition flight takes (on :root)
// --tilt    the rotation a word carries mid-flight, set per name on the image pairs
// -------------------------------------------------------------------------------------------

const hero = document.querySelector('[data-hero]');
const grid = document.querySelector('[data-grid]');
const cta = document.querySelector('.cta');
const back = document.querySelector('.back-cta');
const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let gridOn = false;

function swap() {
  gridOn = !gridOn;
  hero.classList.toggle('is-off', gridOn);
  grid.classList.toggle('is-off', !gridOn);
}

function go() {
  if (reduce || !document.startViewTransition) {
    swap();
    return;
  }
  document.startViewTransition(swap);
}

cta.addEventListener('click', go);
back.addEventListener('click', go);
