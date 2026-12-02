/**
 * Rotate scale: outgoing and incoming full-viewport views simultaneously scale down, counter-
 * rotate, and sweep past each other over a dark architectural stage before locking flush.
 */
import gsap from 'gsap';

gsap.ticker.lagSmoothing(0);

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.45; // seconds for the paired rotate-and-scale crossover
const ROTATE_DEG = 20; // peak tilt angle in degrees as views pass each other
const OUT_SCALE = 0.52; // scale the outgoing view shrinks toward as it leaves
const IN_SCALE = 0.56; // starting scale of the incoming view before expanding to 1
const SHIFT_X = 44; // horizontal travel percentage as the views cross
const EASE = 'sine.inOut'; // paired crossover easing curve
// ---------------------------------------------------------------------------------------------

const views = [...document.querySelectorAll('[data-view]')];
let current = 0;
let busy = false;

gsap.set(views[0], { autoAlpha: 1, zIndex: 2, scale: 1, rotation: 0, xPercent: 0, yPercent: 0 });
gsap.set(views[1], { autoAlpha: 0, zIndex: 1, scale: IN_SCALE, rotation: ROTATE_DEG, xPercent: SHIFT_X, yPercent: -6 });

function transitionTo(next) {
  if (busy || next === current) return;
  busy = true;

  const dir = next > current ? 1 : -1;
  const outView = views[current];
  const inView = views[next];

  outView.classList.add('is-moving');
  inView.classList.add('is-moving');
  gsap.set(outView, { zIndex: 2, pointerEvents: 'none' });
  gsap.set(inView, {
    zIndex: 3,
    autoAlpha: 0,
    scale: IN_SCALE,
    rotation: dir * ROTATE_DEG,
    xPercent: dir * SHIFT_X,
    yPercent: -6,
    pointerEvents: 'none',
  });

  const tl = gsap.timeline({
    onComplete() {
      outView.classList.remove('is-moving');
      inView.classList.remove('is-moving');
      gsap.set(outView, { autoAlpha: 0, zIndex: 1 });
      gsap.set(inView, { zIndex: 2, pointerEvents: 'auto' });
      current = next;
      busy = false;
    },
  });

  tl.to(
    outView,
    {
      scale: OUT_SCALE,
      rotation: -dir * ROTATE_DEG,
      xPercent: -dir * SHIFT_X,
      yPercent: 7,
      duration: DURATION,
      ease: EASE,
    },
    0,
  );
  tl.to(outView, { autoAlpha: 0, duration: DURATION * 0.42, ease: 'power2.in' }, DURATION * 0.58);

  tl.to(
    inView,
    {
      scale: 1,
      rotation: 0,
      xPercent: 0,
      yPercent: 0,
      duration: DURATION,
      ease: EASE,
    },
    0,
  );
  tl.to(inView, { autoAlpha: 1, duration: DURATION * 0.32, ease: 'power2.out' }, 0.03);
}

document.querySelectorAll('[data-trigger]').forEach((button) => {
  button.addEventListener('click', () => transitionTo(current === 0 ? 1 : 0));
});
