/**
 * Zoom blur out-in cut: the outgoing view pulls away in scale into a soft Gaussian blur while the
 * incoming view glides down from a slightly enlarged blurred state into sharp focus.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const OUT_DURATION = 1.2; // seconds for the outgoing scene to pull back and blur
const IN_DURATION = 1.3; // seconds for the incoming scene to glide into sharp focus
const OVERLAP = 0.55; // seconds before outgoing finishes that incoming begins
const OUT_SCALE = 0.88; // scale the outgoing view recedes toward
const IN_SCALE = 1.12; // starting scale of the incoming view
const MAX_BLUR = 20; // px Gaussian blur at peak defocus
// ---------------------------------------------------------------------------------------------

const scenes = [...document.querySelectorAll('[data-scene]')];
const trigger = document.querySelector('[data-trigger]');
const status = document.querySelector('[data-status]');

let current = 0;
let busy = false;

gsap.set(scenes[0], { zIndex: 2, autoAlpha: 1, scale: 1, filter: 'blur(0px)' });
gsap.set(scenes[1], { zIndex: 1, autoAlpha: 0, scale: IN_SCALE, filter: `blur(${MAX_BLUR}px)` });

function swap() {
  if (busy) return;
  busy = true;
  const next = 1 - current;
  const outEl = scenes[current];
  const inEl = scenes[next];

  trigger.textContent = next === 1 ? 'Return to Lens 01' : 'Rack Focus';
  status.textContent = next === 1 ? 'LENS 02' : 'LENS 01';

  gsap.set(inEl, { zIndex: 3, autoAlpha: 0, scale: IN_SCALE, filter: `blur(${MAX_BLUR}px)` });
  gsap.set(outEl, { zIndex: 2 });

  const tl = gsap.timeline({
    onComplete: () => {
      gsap.set(outEl, { zIndex: 1, autoAlpha: 0, scale: 1, filter: 'blur(0px)' });
      gsap.set(inEl, { zIndex: 2 });
      current = next;
      busy = false;
    },
  });

  tl.to(outEl, {
    scale: OUT_SCALE,
    autoAlpha: 0,
    filter: `blur(${MAX_BLUR}px)`,
    duration: OUT_DURATION,
    ease: 'power2.inOut',
  }, 0)
    .to(inEl, {
      scale: 1,
      autoAlpha: 1,
      filter: 'blur(0px)',
      duration: IN_DURATION,
      ease: 'power2.out',
    }, OUT_DURATION - OVERLAP);
}

trigger.addEventListener('click', swap);
