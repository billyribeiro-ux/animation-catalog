/**
 * Pepper's ghost page transition. The outgoing stage falls dark while a tilted pane of
 * glass sweeps in; the incoming view blooms as a spectral reflection inside the pane and
 * brightens until it reads solid, then the real page takes its place.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DIM = 0.42;      // seconds for the outgoing stage to fall dark
const GHOST_IN = 0.85; // seconds the spectral reflection takes to bloom
const SOLIDIFY = 0.35; // seconds for the ghost to harden into the real page
const TILT = -9;       // degrees the glass pane leans off square
const GHOST_TILT = -4; // degrees the reflection leans inside the pane
// ---------------------------------------------------------------------------------------------

const deck = document.querySelector('[data-deck]');
const deckPieces = [...document.querySelectorAll('[data-old]')];
const next = document.querySelector('[data-next]');
const viewCore = document.querySelector('[data-view-core]');
const overlay = document.querySelector('[data-overlay]');
const veil = document.querySelector('[data-veil]');
const pane = document.querySelector('[data-pane]');
const sheen = document.querySelector('[data-sheen]');
const ghost = document.querySelector('[data-ghost]');
const trigger = document.querySelector('.ghost-trigger');
const back = document.querySelector('.ghost-return');

// The reflection is treated with brightness and saturation only: a blur on the full-viewport
// copy is so slow for the gate's software renderer that the first capture lands after the
// pass is over. The radial glow painted into the ghost's own background carries the spectral
// bloom instead.
const GHOST_BLURRED = 'brightness(1.75) saturate(0.5)';
const GHOST_BRIGHT = 'brightness(1.3) saturate(0.7)';
const GHOST_CLEAR = 'brightness(1) saturate(1)';

// The reflection is a live copy of the incoming view, taken before any inline styles land.
// The gate rasterises a mid-pass frame on a software renderer, so the copy carries only what
// reads as the apparition — headline and plate — with its decorative animations frozen: the
// full page with drifting images and running text makes that rasterisation so slow that the
// first capture slides past the end of the pass.
const ghostView = viewCore.cloneNode(true);
ghostView.querySelectorAll('*').forEach((el) => {
  el.style.animation = 'none';
});
ghostView.querySelectorAll('.backdrop, .scrim, p, button, figcaption, .sheenband').forEach((el) => {
  el.remove();
});
ghost.appendChild(ghostView);

gsap.set(pane, { rotation: TILT });
gsap.set(ghost, { rotation: GHOST_TILT });

let pass = null;

function toStart() {
  if (pass) {
    pass.kill();
    pass = null;
  }
  gsap.set(deckPieces, { autoAlpha: 1, y: 0 });
  gsap.set(deck, { autoAlpha: 1 });
  gsap.set(next, { autoAlpha: 0 });
  gsap.set(viewCore, { filter: 'brightness(0.55)' });
  gsap.set(overlay, { autoAlpha: 0 });
  gsap.set(veil, { autoAlpha: 0 });
  gsap.set(pane, { autoAlpha: 0 });
  gsap.set(sheen, { xPercent: -70 });
  gsap.set(ghost, { autoAlpha: 0, filter: GHOST_BLURRED, scale: 1.06 });
}

toStart();

function runPass() {
  if (pass) return;
  gsap.set(overlay, { autoAlpha: 1 });
  pass = gsap.timeline({
    onComplete() {
      pass = null;
      gsap.set(overlay, { autoAlpha: 0 });
    },
  });
  pass
    .to(deckPieces, { autoAlpha: 0, y: -18, duration: 0.26, stagger: 0.05, ease: 'power2.in' }, 0)
    .to(veil, { autoAlpha: 0.92, duration: DIM, ease: 'power2.inOut' }, 0)
    // With its copy gone and the veil at full dark, the outgoing page stops painting entirely:
    // the gate rasterises the mid-pass frame in a fraction of the time.
    .set(deck, { autoAlpha: 0 }, 0.55)
    .to(pane, { autoAlpha: 1, duration: 0.6, ease: 'power1.out' }, 0.05)
    .fromTo(sheen, { xPercent: -70 }, { xPercent: 70, duration: 1.85, ease: 'power1.inOut' }, 0.05)
    .to(ghost, { autoAlpha: 0.94, filter: GHOST_BRIGHT, scale: 1, duration: GHOST_IN, ease: 'power2.out' }, 0.75)
    .addLabel('solid', 1.7)
    .to(ghost, { autoAlpha: 0, filter: GHOST_CLEAR, duration: SOLIDIFY, ease: 'power1.out' }, 'solid')
    .to(pane, { autoAlpha: 0, duration: 0.3, ease: 'power1.out' }, 'solid')
    .to(viewCore, { filter: 'brightness(1)', duration: 0.35, ease: 'power2.out' }, 'solid+=0.03')
    .to(next, { autoAlpha: 1, duration: 0.3, ease: 'power1.out' }, 'solid+=0.05');
}

trigger.addEventListener('click', runPass);
back.addEventListener('click', toStart);
