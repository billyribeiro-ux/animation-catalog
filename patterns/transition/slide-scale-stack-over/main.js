/**
 * Slide scale stack over: the outgoing view scales slightly down and dims into the background
 * while the incoming view slides cleanly over it from the right edge.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.95; // seconds for the stack-over slide
const RECEDE_SCALE = 0.89; // scale the outgoing view recedes to
const DIM_BRIGHTNESS = 0.42; // brightness of the receding view
const EASE = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const scenes = [...document.querySelectorAll('[data-scene]')];
const trigger = document.querySelector('[data-trigger]');
const status = document.querySelector('[data-status]');

let stacked = false;
let busy = false;

gsap.set(scenes[0], { zIndex: 1, scale: 1, filter: 'brightness(1)', borderRadius: 0 });
gsap.set(scenes[1], { zIndex: 2, xPercent: 100 });

function toggle() {
  if (busy) return;
  busy = true;
  stacked = !stacked;
  trigger.textContent = stacked ? 'Back to Index' : 'Open Case Study';
  status.textContent = stacked ? 'VIEW 02' : 'VIEW 01';

  const tl = gsap.timeline({
    onComplete: () => {
      busy = false;
    },
  });

  if (stacked) {
    tl.to(scenes[0], {
      scale: RECEDE_SCALE,
      filter: `brightness(${DIM_BRIGHTNESS})`,
      borderRadius: 16,
      duration: DURATION,
      ease: EASE,
    }, 0).to(scenes[1], {
      xPercent: 0,
      duration: DURATION,
      ease: EASE,
    }, 0);
  } else {
    tl.to(scenes[1], {
      xPercent: 100,
      duration: DURATION,
      ease: EASE,
    }, 0).to(scenes[0], {
      scale: 1,
      filter: 'brightness(1)',
      borderRadius: 0,
      duration: DURATION,
      ease: EASE,
    }, 0);
  }
}

trigger.addEventListener('click', toggle);
