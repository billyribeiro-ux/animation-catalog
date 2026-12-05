/**
 * Foldable device swap. The screen is split at the hinge into two panes: the top pane folds
 * shut over the bottom one with a bend-shading gradient peaking mid-fold and a glint on the
 * hinge, then the closed slab hands off to a dual-pane layout that swings open from the hinge.
 * The fold is kept slow and creeps near the crease so the bend reads across several beats.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FOLD_IN = 1.0; // seconds to fold the flap to just past perpendicular
const HOLD = 0.2; // seconds the flap creeps near the crease
const SNAP = 0.15; // seconds for the final snap shut
const SWING = 0.42; // seconds for the dual pane to swing open
const BEND_PEAK = 0.95; // opacity of the bend shading at the snap
// ---------------------------------------------------------------------------------------------

const swapBtn = document.querySelector('[data-swap]');
const fold = document.querySelector('[data-fold]');
const paneTop = document.querySelector('[data-pane-top]');
const shadeTop = document.querySelector('[data-shade-top]');
const shadeBot = document.querySelector('[data-shade-bot]');
const glint = document.querySelector('[data-glint]');
const duo = document.querySelector('[data-duo]');
const sheen = document.querySelector('[data-sheen]');

// Mirror the inbox UI into the bottom half so the flat screen reads as one seamless pane.
document.querySelector('[data-ui-clone]').innerHTML = document.querySelector('[data-ui]').innerHTML;

gsap.set(paneTop, { rotationX: 0, transformOrigin: '50% 100%' });
gsap.set(duo, { autoAlpha: 0, rotationY: -70, transformOrigin: '0% 50%' });

gsap.to('[data-badge]', {
  scale: 1.16,
  transformOrigin: '50% 50%',
  duration: 0.9,
  repeat: -1,
  yoyo: true,
  ease: 'sine.inOut',
});

const FOLD_END = 0.15 + FOLD_IN + HOLD + SNAP;

const tl = gsap.timeline({ paused: true });
tl.to(paneTop, { rotationX: -98, duration: FOLD_IN, ease: 'power1.inOut' }, 0.15)
  .to(shadeTop, { opacity: 0.58, duration: FOLD_IN, ease: 'power1.inOut' }, 0.15)
  .to(paneTop, { rotationX: -122, duration: HOLD, ease: 'sine.inOut' }, 0.15 + FOLD_IN)
  .to(shadeTop, { opacity: 0.74, duration: HOLD }, '<')
  .to(paneTop, { rotationX: -179, duration: SNAP, ease: 'power3.in' }, 0.15 + FOLD_IN + HOLD)
  .to(shadeTop, { opacity: BEND_PEAK, duration: SNAP }, '<')
  .to(shadeBot, { opacity: 0.55, duration: SNAP }, '<')
  .fromTo(glint, { opacity: 0 }, { opacity: 1, duration: 0.08, ease: 'power1.in' }, FOLD_END - 0.07)
  .to(glint, { opacity: 0, duration: 0.24, ease: 'power2.out' }, FOLD_END + 0.01)
  .to(fold, { autoAlpha: 0, duration: 0.12, ease: 'none' }, FOLD_END)
  .to(duo, { autoAlpha: 1, rotationY: 0, duration: SWING, ease: 'power3.out' }, FOLD_END - 0.02)
  .fromTo(
    duo.querySelectorAll('.row, .mail-head, .duo-right p, .reply'),
    { y: 16, autoAlpha: 0 },
    { y: 0, autoAlpha: 1, duration: 0.3, ease: 'power2.out', stagger: 0.05 },
    FOLD_END + 0.12
  )
  .fromTo(sheen, { x: -300 }, { x: 760, duration: 0.5, ease: 'power1.inOut' }, FOLD_END + 0.42);

let open = false;
tl.eventCallback('onReverseComplete', () => {
  open = false;
  gsap.set(shadeTop, { opacity: 0 });
  gsap.set(shadeBot, { opacity: 0 });
});

swapBtn.addEventListener('click', () => {
  if (tl.isActive()) return;
  if (!open) {
    open = true;
    tl.play();
  } else {
    tl.reverse();
  }
});
