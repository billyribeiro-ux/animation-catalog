/**
 * Split-screen reveal transition.
 *
 * The viewport is divided into two halves that travel in opposite vertical directions: the
 * outgoing left panel rises while its right panel drops, and the incoming view's halves slide
 * in from the opposite edges with a subtle image scale settle.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2.0; // seconds for the split-screen reveal
const EASE = 'power2.inOut'; // symmetric curve that keeps both halves visibly mid-flight
const IMAGE_SCALE = 1.12; // starting scale on the incoming artwork before it settles to 1
// ---------------------------------------------------------------------------------------------

const views = [...document.querySelectorAll('[data-view]')];
const triggers = [...document.querySelectorAll('[data-trigger]')];

let activeIndex = 0;
let busy = false;

// Park the inactive view off-screen in its split starting positions.
views.forEach((view, index) => {
  if (index === activeIndex) return;
  gsap.set(view.querySelector('[data-left]'), { yPercent: 100 });
  gsap.set(view.querySelector('[data-right]'), { yPercent: -100 });
});

function transitionTo(nextIndex) {
  if (busy || nextIndex === activeIndex) return;
  busy = true;

  const fromView = views[activeIndex];
  const toView = views[nextIndex];
  const fromLeft = fromView.querySelector('[data-left]');
  const fromRight = fromView.querySelector('[data-right]');
  const toLeft = toView.querySelector('[data-left]');
  const toRight = toView.querySelector('[data-right]');
  const toImg = toRight.querySelector('img');

  gsap.set(toView, { zIndex: 3 });
  gsap.set(toLeft, { yPercent: 100 });
  gsap.set(toRight, { yPercent: -100 });
  gsap.set(toImg, { scale: IMAGE_SCALE });

  const tl = gsap.timeline({
    defaults: { duration: DURATION, ease: EASE },
    onComplete() {
      fromView.classList.remove('is-active');
      toView.classList.add('is-active');
      gsap.set(fromView, { zIndex: 1 });
      gsap.set(toView, { zIndex: 2 });
      activeIndex = nextIndex;
      busy = false;
    },
  });

  tl.to(fromLeft, { yPercent: -100 }, 0)
    .to(fromRight, { yPercent: 100 }, 0)
    .to(toLeft, { yPercent: 0 }, 0)
    .to(toRight, { yPercent: 0 }, 0)
    .to(toImg, { scale: 1 }, 0);
}

triggers.forEach((button) => {
  button.addEventListener('click', () => {
    transitionTo(activeIndex === 0 ? 1 : 0);
  });
});
