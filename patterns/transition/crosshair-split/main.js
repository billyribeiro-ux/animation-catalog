/**
 * Crosshair split transition.
 *
 * Clicking the trigger snaps horizontal and vertical crosshair hairlines across the center,
 * clones the outgoing view into four clipped quadrant layers, and slides all four quadrants
 * diagonally outward to reveal the incoming view rising behind the intersection.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const LOCK_DURATION = 0.24; // seconds for the crosshair axes to lock across the screen
const SPLIT_DURATION = 1.18; // seconds for the four quadrants to slide apart diagonally
const SPLIT_OFFSET = 56; // percent each quadrant travels along x and y to clear the viewport
const REVEAL_SCALE = 0.93; // starting scale of the incoming view beneath the split
// ---------------------------------------------------------------------------------------------

const QUADRANTS = [
  { name: 'quad--tl', dx: -SPLIT_OFFSET, dy: -SPLIT_OFFSET },
  { name: 'quad--tr', dx: SPLIT_OFFSET, dy: -SPLIT_OFFSET },
  { name: 'quad--bl', dx: -SPLIT_OFFSET, dy: SPLIT_OFFSET },
  { name: 'quad--br', dx: SPLIT_OFFSET, dy: SPLIT_OFFSET },
];

const views = [...document.querySelectorAll('[data-view]')];
const trigger = document.querySelector('[data-trigger]');
const triggerLabel = document.querySelector('[data-trigger-label]');
const splitLayer = document.querySelector('[data-split-layer]');
const crosshair = document.querySelector('[data-crosshair]');
const axisH = document.querySelector('[data-axis-h]');
const axisV = document.querySelector('[data-axis-v]');
const reticle = document.querySelector('[data-reticle]');

let activeIndex = 0;
let busy = false;

function runSplit() {
  if (busy) return;
  busy = true;

  const outgoing = views[activeIndex];
  const nextIndex = (activeIndex + 1) % views.length;
  const incoming = views[nextIndex];

  // Clone the outgoing view into four clipped quadrants so the live view can swap immediately.
  splitLayer.replaceChildren();
  const quadEls = QUADRANTS.map((quad) => {
    const wrap = document.createElement('div');
    wrap.className = `quad ${quad.name}`;
    const clone = outgoing.cloneNode(true);
    clone.classList.add('is-active');
    wrap.appendChild(clone);
    splitLayer.appendChild(wrap);
    return { el: wrap, dx: quad.dx, dy: quad.dy };
  });

  outgoing.classList.remove('is-active');
  incoming.classList.add('is-active');
  activeIndex = nextIndex;
  triggerLabel.textContent = activeIndex === 0 ? 'Split Sector' : 'Return Sector';

  splitLayer.style.visibility = 'visible';
  crosshair.style.visibility = 'visible';

  gsap.set(incoming, { scale: REVEAL_SCALE });
  gsap.set(axisH, { scaleX: 0, autoAlpha: 1 });
  gsap.set(axisV, { scaleY: 0, autoAlpha: 1 });
  gsap.set(reticle, { scale: 0.25, autoAlpha: 0 });

  const timeline = gsap.timeline({
    onComplete() {
      splitLayer.replaceChildren();
      splitLayer.style.visibility = 'hidden';
      crosshair.style.visibility = 'hidden';
      gsap.set(incoming, { clearProps: 'transform' });
      busy = false;
    },
  });

  timeline
    .to(axisH, { scaleX: 1, duration: LOCK_DURATION, ease: 'power3.out' }, 0)
    .to(axisV, { scaleY: 1, duration: LOCK_DURATION, ease: 'power3.out' }, 0)
    .to(reticle, { scale: 1, autoAlpha: 1, duration: LOCK_DURATION, ease: 'back.out(1.8)' }, 0.04);

  for (const quad of quadEls) {
    timeline.to(quad.el, {
      xPercent: quad.dx,
      yPercent: quad.dy,
      duration: SPLIT_DURATION,
      ease: 'power2.inOut',
    }, LOCK_DURATION * 0.85);
  }

  timeline
    .to(incoming, {
      scale: 1,
      duration: SPLIT_DURATION,
      ease: 'power3.out',
    }, LOCK_DURATION * 0.85)
    .to([axisH, axisV], {
      autoAlpha: 0,
      duration: 0.4,
      ease: 'power2.in',
    }, LOCK_DURATION + SPLIT_DURATION * 0.55)
    .to(reticle, {
      scale: 2.2,
      autoAlpha: 0,
      duration: 0.45,
      ease: 'power2.out',
    }, LOCK_DURATION + SPLIT_DURATION * 0.25);
}

trigger.addEventListener('click', runSplit);
