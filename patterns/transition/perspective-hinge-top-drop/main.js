/**
 * Perspective hinge top drop.
 *
 * The outgoing view pivots around its top edge in 3D perspective (rotateX), darkening as it
 * swings away while casting a receding shadow over the incoming view settling up from behind.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2.25; // seconds for the top-hinged 3D swing and reveal
const HINGE_ANGLE = -92; // degrees the outgoing view rotates backward around its top edge
const DROP_Y = 0; // vertical offset in px along the hinge axis
const BACK_SCALE = 0.93; // starting recessed scale of the incoming scene behind the shutter
const EASE = 'sine.inOut';
// ---------------------------------------------------------------------------------------------

const views = [...document.querySelectorAll('[data-view]')];
const trigger = document.querySelector('[data-trigger]');
const triggerLabel = document.querySelector('[data-trigger-label]');

const LABELS = ['Release Top Hinge', 'Return to Reel 01'];
let activeIndex = 0;
let timeline = null;

function setResting(index) {
  const other = 1 - index;
  gsap.set(views[index], {
    zIndex: 3,
    rotationX: 0,
    y: 0,
    z: 0,
    scale: 1,
    autoAlpha: 1,
  });
  gsap.set(views[index].querySelector('[data-shade]'), { opacity: 0 });
  gsap.set(views[index].querySelector('[data-cast]'), { opacity: 0 });

  gsap.set(views[other], {
    zIndex: 1,
    rotationX: 0,
    y: 0,
    z: 0,
    scale: BACK_SCALE,
    autoAlpha: 0,
  });
  gsap.set(views[other].querySelector('[data-shade]'), { opacity: 0 });
  gsap.set(views[other].querySelector('[data-cast]'), { opacity: 0 });

  triggerLabel.textContent = LABELS[index];
  trigger.classList.toggle('is-light', index === 1);
}

function dropHinge() {
  if (timeline && timeline.isActive()) return;

  const outgoing = views[activeIndex];
  const nextIndex = 1 - activeIndex;
  const incoming = views[nextIndex];

  const outShade = outgoing.querySelector('[data-shade]');
  const inCast = incoming.querySelector('[data-cast]');

  gsap.set(outgoing, {
    zIndex: 4,
    transformOrigin: '50% 0%',
    rotationX: 0,
    y: 0,
    scale: 1,
    autoAlpha: 1,
  });
  gsap.set(incoming, {
    zIndex: 2,
    transformOrigin: '50% 50%',
    rotationX: 0,
    y: 0,
    scale: BACK_SCALE,
    autoAlpha: 1,
  });
  gsap.set(outShade, { opacity: 0 });
  gsap.set(inCast, { opacity: 0.72 });

  timeline = gsap.timeline({
    onComplete() {
      activeIndex = nextIndex;
      setResting(activeIndex);
    },
  });

  // Outgoing view hinges from its top edge in 3D perspective.
  timeline.to(
    outgoing,
    {
      rotationX: HINGE_ANGLE,
      y: DROP_Y,
      duration: DURATION * 0.9,
      ease: EASE,
    },
    0
  );
  timeline.to(
    outgoing,
    { autoAlpha: 0, duration: DURATION * 0.24, ease: 'power1.in' },
    DURATION * 0.74
  );
  timeline.to(
    outShade,
    { opacity: 0.68, duration: DURATION * 0.75, ease: 'power2.in' },
    0
  );

  // Incoming scene behind rises to full scale as the cast shadow clears.
  timeline.to(
    incoming,
    { scale: 1, duration: DURATION, ease: 'power2.out' },
    DURATION * 0.08
  );
  timeline.to(
    inCast,
    { opacity: 0, duration: DURATION * 0.85, ease: 'power2.out' },
    DURATION * 0.15
  );

  triggerLabel.textContent = LABELS[nextIndex];
  trigger.classList.toggle('is-light', nextIndex === 1);
}

setResting(activeIndex);
trigger.addEventListener('click', dropHinge);
