/**
 * Blur-out / scale-in view transition.
 *
 * The outgoing view expands slightly and dissolves into a deep Gaussian blur while the incoming
 * view scales up from recessed depth into sharp focus, overlapping across the midpoint so both
 * planes read together during the handoff.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.95; // total seconds for the cross-transition
const BLUR_OUT = 14; // px peak blur on the outgoing view
const SCALE_OUT = 1.12; // outgoing expansion as it dissolves
const SCALE_IN = 0.62; // starting scale of the incoming view
const OVERLAP = 0.25; // seconds after start when the incoming view begins scaling in
const EASE_OUT = 'power1.inOut';
const EASE_IN = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const deck = document.querySelector('[data-deck]');
const views = [...document.querySelectorAll('[data-view]')];
const button = document.querySelector('[data-switch]');
const label = document.querySelector('[data-label]');
const labels = ['Next Room', 'Previous Room'];

let active = 0;
let busy = false;

gsap.set(views[0], { autoAlpha: 1, scale: 1, zIndex: 2 });
gsap.set(views[1], { autoAlpha: 0, scale: SCALE_IN, borderRadius: 24, zIndex: 1 });

function transitionTo(next) {
  if (busy || next === active) return;
  busy = true;

  const outgoing = views[active];
  const incoming = views[next];
  const outParts = outgoing.querySelectorAll('.copy, .frame');
  const outDur = DURATION * 0.9;
  const inDur = DURATION - OVERLAP;

  gsap.set(outgoing, { zIndex: 1, pointerEvents: 'none' });
  gsap.set(incoming, {
    zIndex: 2,
    autoAlpha: 0,
    scale: SCALE_IN,
    borderRadius: 24,
    outline: '1px solid rgba(255, 255, 255, 0.28)',
    pointerEvents: 'auto',
  });
  incoming.removeAttribute('aria-hidden');

  const tl = gsap.timeline({
    onComplete() {
      outgoing.setAttribute('aria-hidden', 'true');
      gsap.set(outgoing, { scale: 1, borderRadius: 0, zIndex: 1 });
      gsap.set(outParts, { clearProps: 'filter' });
      gsap.set(incoming, { clearProps: 'outline,borderRadius' });
      active = next;
      busy = false;
    },
  });

  tl.to(
    outgoing,
    {
      scale: SCALE_OUT,
      autoAlpha: 0,
      duration: outDur,
      ease: EASE_OUT,
    },
    0,
  )
    .to(
      outParts,
      {
        filter: `blur(${BLUR_OUT}px)`,
        duration: outDur * 0.75,
        ease: EASE_OUT,
      },
      0,
    )
    .to(
      incoming,
      {
        autoAlpha: 1,
        duration: inDur * 0.35,
        ease: 'power2.out',
      },
      OVERLAP,
    )
    .to(
      incoming,
      {
        scale: 1,
        borderRadius: 0,
        duration: inDur,
        ease: EASE_IN,
      },
      OVERLAP,
    );

  deck.classList.toggle('is-dark', next === 1);
  label.textContent = labels[next];
}

button.addEventListener('click', () => transitionTo(1 - active));
