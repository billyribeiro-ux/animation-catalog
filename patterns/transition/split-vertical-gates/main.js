/**
 * Split vertical 3D gates transition.
 *
 * Left and right full-height bronze panels hinge along the outer viewport edges in 3D
 * perspective, swinging inward to close at the center seam while the outgoing gallery
 * recedes, swapping views at closure, and swinging open to unveil the incoming wing.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const CLOSE_DURATION = 0.45; // seconds for the twin gates to swing shut
const OPEN_DURATION = 0.6; // seconds for the twin gates to swing open
const OPEN_ANGLE = 96; // degrees rotated outward when parked off-edge
const HOLD = 0.08; // pause in seconds with both gates sealed
const SCENE_RECEDE = 0.93; // subtle scale-down on the view behind the closing gates
const EASE_CLOSE = 'power2.inOut';
const EASE_OPEN = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const views = [...document.querySelectorAll('[data-view]')];
const gateLeft = document.querySelector('[data-gate="left"]');
const gateRight = document.querySelector('[data-gate="right"]');
const shadeLeft = document.querySelector('[data-shade="left"]');
const shadeRight = document.querySelector('[data-shade="right"]');
const trigger = document.querySelector('[data-trigger]');
const triggerLabel = document.querySelector('[data-trigger-label]');

gsap.set(gateLeft, { rotateY: -OPEN_ANGLE, autoAlpha: 0 });
gsap.set(gateRight, { rotateY: OPEN_ANGLE, autoAlpha: 0 });
gsap.set([shadeLeft, shadeRight], { opacity: 0.45 });

let activeIndex = 0;
let busy = false;

function runTransition() {
  if (busy) return;
  busy = true;

  const nextIndex = (activeIndex + 1) % views.length;
  const currentView = views[activeIndex];
  const nextView = views[nextIndex];

  const openAt = CLOSE_DURATION + HOLD;

  const tl = gsap.timeline({
    onComplete() {
      activeIndex = nextIndex;
      triggerLabel.textContent = activeIndex === 0 ? 'Enter Wing II' : 'Return Wing I';
      gsap.set([gateLeft, gateRight], { autoAlpha: 0 });
      busy = false;
    },
  });

  // Reveal gates at outer hinges and swing inward to 0deg center closure.
  tl.set([gateLeft, gateRight], { autoAlpha: 1 }, 0);
  tl.to(gateLeft, { rotateY: 0, duration: CLOSE_DURATION, ease: EASE_CLOSE }, 0);
  tl.to(gateRight, { rotateY: 0, duration: CLOSE_DURATION, ease: EASE_CLOSE }, 0);
  tl.to([shadeLeft, shadeRight], { opacity: 0, duration: CLOSE_DURATION, ease: EASE_CLOSE }, 0);
  tl.to(currentView, { scale: SCENE_RECEDE, duration: CLOSE_DURATION, ease: 'power2.in' }, 0);

  // Swap views while both gates seal the viewport.
  tl.add(() => {
    currentView.classList.remove('is-active');
    nextView.classList.add('is-active');
    gsap.set(currentView, { scale: 1 });
    gsap.set(nextView, { scale: SCENE_RECEDE });
  }, CLOSE_DURATION + HOLD * 0.5);

  // Swing both gates outward in 3D perspective and bring the incoming wing forward.
  tl.to(gateLeft, { rotateY: -OPEN_ANGLE, duration: OPEN_DURATION, ease: EASE_OPEN }, openAt);
  tl.to(gateRight, { rotateY: OPEN_ANGLE, duration: OPEN_DURATION, ease: EASE_OPEN }, openAt);
  tl.to([shadeLeft, shadeRight], { opacity: 0.5, duration: OPEN_DURATION, ease: EASE_OPEN }, openAt);
  tl.to(nextView, { scale: 1, duration: OPEN_DURATION, ease: EASE_OPEN }, openAt);
}

trigger.addEventListener('click', runTransition);
