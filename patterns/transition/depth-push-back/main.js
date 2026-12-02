/**
 * Depth push-back transition.
 *
 * The outgoing view detaches with rounded corners and recedes deep along the negative Z axis
 * with 3D perspective tilt and atmospheric darkening, while the incoming view glides forward
 * from the foreground bottom to lock flush to the viewport.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PUSH_DURATION = 1.3; // seconds for the old view to recede into 3D space
const ENTER_DELAY = 0.62; // seconds before the incoming view glides up across the foreground
const ENTER_DURATION = 0.98; // seconds for the incoming view to travel flush to the viewport
const PUSH_Z = -560; // px translation along the Z axis into the background void
const PUSH_ROT_X = 11; // degrees backward X tilt as the old view recedes
const PUSH_ROT_Y = -7; // degrees subtle Y turn for unmistakable 3D perspective
const VEIL_OPACITY = 0.36; // atmospheric darkening on the receding plane
// ---------------------------------------------------------------------------------------------

const views = [...document.querySelectorAll('[data-view]')];

let current = 0;
let busy = false;

function goTo(nextIndex) {
  if (busy || nextIndex === current) return;
  busy = true;

  const outgoing = views[current];
  const incoming = views[nextIndex];
  const outVeil = outgoing.querySelector('[data-veil]');
  const inVeil = incoming.querySelector('[data-veil]');

  gsap.set(outgoing, {
    zIndex: 2,
    visibility: 'visible',
    transformOrigin: '50% 42%',
    z: 0,
    yPercent: 0,
    rotationX: 0,
    rotationY: 0,
    borderRadius: 0,
  });
  gsap.set(outVeil, { opacity: 0 });

  gsap.set(incoming, {
    zIndex: 4,
    visibility: 'visible',
    transformOrigin: '50% 100%',
    yPercent: 106,
    z: 80,
    rotationX: -7,
    rotationY: 0,
    borderRadius: 24,
    boxShadow: '0 -24px 64px rgba(0, 0, 0, 0.55)',
  });
  gsap.set(inVeil, { opacity: 0 });

  const tl = gsap.timeline({
    onComplete() {
      outgoing.classList.remove('is-active');
      incoming.classList.add('is-active');
      gsap.set(outgoing, {
        visibility: 'hidden',
        clearProps: 'transform,borderRadius,zIndex,boxShadow',
      });
      gsap.set(outVeil, { opacity: 0 });
      gsap.set(incoming, {
        clearProps: 'transform,borderRadius,zIndex,boxShadow,visibility',
      });
      current = nextIndex;
      busy = false;
    },
  });

  // 1. Old view detaches and recedes deep into 3D space against the dark void.
  tl.to(
    outgoing,
    {
      z: PUSH_Z,
      yPercent: -12,
      rotationX: PUSH_ROT_X,
      rotationY: PUSH_ROT_Y,
      borderRadius: 24,
      duration: PUSH_DURATION,
      ease: 'power2.out',
    },
    0
  );
  tl.to(outVeil, { opacity: VEIL_OPACITY, duration: PUSH_DURATION, ease: 'power2.out' }, 0);

  // 2. New view glides smoothly up across the foreground while the old view sits receded behind it.
  tl.to(
    incoming,
    {
      yPercent: 0,
      z: 0,
      rotationX: 0,
      borderRadius: 0,
      boxShadow: '0 0 0 rgba(0, 0, 0, 0)',
      duration: ENTER_DURATION,
      ease: 'power2.inOut',
    },
    ENTER_DELAY
  );
}

document.querySelector('[data-trigger]').addEventListener('click', () => goTo(1));
document.querySelector('[data-trigger-back]').addEventListener('click', () => goTo(0));
