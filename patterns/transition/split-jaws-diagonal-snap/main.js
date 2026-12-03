/**
 * Split jaws diagonal snap transition.
 * Two opposing matte panels tilted at 45 degrees close across the viewport, swap the
 * underlying views on contact, and part smoothly.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const JAW_ANGLE = -45; // degrees of the diagonal shutter seam
const CLOSE_DURATION = 1.12; // seconds for the jaws to snap shut
const HOLD_DURATION = 0.05; // brief pause while sealed before parting
const OPEN_DURATION = 0.78; // seconds for the jaws to part smoothly
const CLOSE_EASE = 'power2.inOut';
const OPEN_EASE = 'power2.out';
// ---------------------------------------------------------------------------------------------

const scenes = [...document.querySelectorAll('[data-scene]')];
const triggers = [...document.querySelectorAll('[data-trigger]')];
const axis = document.querySelector('[data-axis]');
const upper = document.querySelector('[data-jaw="upper"]');
const lower = document.querySelector('[data-jaw="lower"]');

axis.style.transform = `translate(-50%, -50%) rotate(${JAW_ANGLE}deg)`;
gsap.set(upper, { yPercent: -104 });
gsap.set(lower, { yPercent: 104 });

let activeIndex = 0;
let busy = false;

function swapScene(nextIndex) {
  scenes.forEach((scene, index) => {
    scene.classList.toggle('is-active', index === nextIndex);
  });
  activeIndex = nextIndex;
}

function runTransition() {
  if (busy) return;
  busy = true;
  const nextIndex = (activeIndex + 1) % scenes.length;
  const openAt = CLOSE_DURATION + HOLD_DURATION;

  const tl = gsap.timeline({
    onComplete() {
      busy = false;
    },
  });

  tl.to(upper, { yPercent: 0, duration: CLOSE_DURATION, ease: CLOSE_EASE }, 0)
    .to(lower, { yPercent: 0, duration: CLOSE_DURATION, ease: CLOSE_EASE }, 0)
    .call(() => swapScene(nextIndex), null, CLOSE_DURATION + HOLD_DURATION * 0.5)
    .to(upper, { yPercent: -104, duration: OPEN_DURATION, ease: OPEN_EASE }, openAt)
    .to(lower, { yPercent: 104, duration: OPEN_DURATION, ease: OPEN_EASE }, openAt);
}

triggers.forEach((button) => {
  button.addEventListener('click', runTransition);
});
