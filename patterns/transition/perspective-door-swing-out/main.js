/**
 * Perspective door swing-out transition.
 * The outgoing scene hinges along its left edge and swings outward toward the viewer in 3D
 * perspective while the incoming scene behind it settles smoothly into full scale.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.95; // seconds for the door to swing open or closed
const SWING_ANGLE = -104; // degrees around the Y-axis (negative swings toward the viewer)
const BEHIND_SCALE = 0.93; // resting scale of the hidden scene before reveal
const EASE = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const door = document.querySelector('[data-view-a]');
const behind = document.querySelector('[data-view-b]');
const trigger = document.querySelector('[data-trigger]');

let open = false;
let busy = false;

gsap.set(behind, { scale: BEHIND_SCALE });

function toggle() {
  if (busy) return;
  busy = true;
  open = !open;

  const tl = gsap.timeline({
    onComplete() {
      trigger.textContent = open ? 'Close Gallery Door' : 'Swing Door Open';
      busy = false;
    },
  });

  if (open) {
    tl.to(door, { rotateY: SWING_ANGLE, duration: DURATION, ease: EASE }, 0)
      .to(behind, { scale: 1, duration: DURATION, ease: 'power2.out' }, 0);
  } else {
    tl.to(door, { rotateY: 0, duration: DURATION, ease: EASE }, 0)
      .to(behind, { scale: BEHIND_SCALE, duration: DURATION, ease: EASE }, 0);
  }
}

trigger.addEventListener('click', toggle);
