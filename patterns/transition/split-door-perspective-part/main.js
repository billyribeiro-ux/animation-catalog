/**
 * Split door perspective part: left and right viewport halves hinge away from the viewer in 3D
 * perspective around their outer edges, revealing the incoming scene underneath.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2.1; // seconds for the doors to swing open or shut
const HINGE_ANGLE = 104; // degrees each door leaf rotates away in 3D space
const UNDER_SCALE = 0.92; // starting scale of the revealed scene before it settles to 1
const EASE = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const doorLeft = document.querySelector('[data-door-left]');
const doorRight = document.querySelector('[data-door-right]');
const under = document.querySelector('[data-under]');
const trigger = document.querySelector('[data-trigger]');
const status = document.querySelector('[data-status]');

let open = false;
let busy = false;

gsap.set(under, { scale: UNDER_SCALE, filter: 'brightness(0.72)' });

function toggle() {
  if (busy) return;
  busy = true;
  open = !open;
  trigger.textContent = open ? 'Return to Gallery' : 'Open Pavilion';
  status.textContent = open ? '02 / 02' : '01 / 02';

  const tl = gsap.timeline({
    onComplete: () => {
      busy = false;
    },
  });

  if (open) {
    tl.to(doorLeft, {
      rotationY: -HINGE_ANGLE,
      filter: 'brightness(0.45)',
      duration: DURATION,
      ease: EASE,
    }, 0)
      .to(doorRight, {
        rotationY: HINGE_ANGLE,
        filter: 'brightness(0.45)',
        duration: DURATION,
        ease: EASE,
      }, 0)
      .to(under, {
        scale: 1,
        filter: 'brightness(1)',
        duration: DURATION * 0.92,
        ease: 'power2.out',
      }, DURATION * 0.08);
  } else {
    tl.to(under, {
      scale: UNDER_SCALE,
      filter: 'brightness(0.72)',
      duration: DURATION * 0.9,
      ease: 'power2.in',
    }, 0)
      .to([doorLeft, doorRight], {
        rotationY: 0,
        filter: 'brightness(1)',
        duration: DURATION,
        ease: EASE,
      }, 0);
  }
}

trigger.addEventListener('click', toggle);
