/**
 * Parallax slide-left push transition.
 * The incoming view slides in from the right edge (100% -> 0%) while the outgoing view drifts
 * left at half speed and dims behind a subtle scrim, creating layered depth.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.9; // seconds for the full slide push
const PARALLAX_RATIO = 0.45; // fraction of viewport width the outgoing view drifts left
const SCRIM_OPACITY = 0.42; // dimming applied to the receding view
const EASE = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const views = [...document.querySelectorAll('[data-view]')];
const trigger = document.querySelector('[data-trigger]');
const indexLabel = document.querySelector('[data-index]');

let active = 0;
let busy = false;

gsap.set(views[0], { xPercent: 0, zIndex: 2 });
gsap.set(views[1], { xPercent: 100, zIndex: 1 });

function swap() {
  if (busy) return;
  busy = true;

  const outgoing = views[active];
  const next = (active + 1) % views.length;
  const incoming = views[next];
  const outScrim = outgoing.querySelector('[data-scrim]');
  const inScrim = incoming.querySelector('[data-scrim]');

  gsap.set(outgoing, { zIndex: 1 });
  gsap.set(incoming, { xPercent: 100, zIndex: 3 });
  gsap.set(inScrim, { opacity: 0 });

  const tl = gsap.timeline({
    onComplete() {
      gsap.set(outgoing, { xPercent: 100, zIndex: 1 });
      gsap.set(outScrim, { opacity: 0 });
      gsap.set(incoming, { zIndex: 2 });
      active = next;
      indexLabel.textContent = `0${active + 1} / 02`;
      trigger.innerHTML = active === 0 ? 'Next Monograph &rarr;' : '&larr; Previous Monograph';
      busy = false;
    },
  });

  tl.to(incoming, { xPercent: 0, duration: DURATION, ease: EASE }, 0)
    .to(outgoing, { xPercent: -100 * PARALLAX_RATIO, duration: DURATION, ease: EASE }, 0)
    .to(outScrim, { opacity: SCRIM_OPACITY, duration: DURATION, ease: 'power1.out' }, 0);
}

trigger.addEventListener('click', swap);
