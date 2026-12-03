/**
 * Horizontal push page transition: the incoming page enters from the right edge while pushing
 * the outgoing page off to the left in lockstep (reversing direction when returning).
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.9; // seconds for both pages to traverse the full viewport width
const EASE = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const views = [...document.querySelectorAll('[data-view]')];
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let activeIndex = 0;
let busy = false;

function transitionTo(nextIndex, direction = 1) {
  if (busy || nextIndex === activeIndex) return;

  const outgoing = views[activeIndex];
  const incoming = views[nextIndex];

  if (reduced) {
    outgoing.classList.remove('is-active');
    outgoing.setAttribute('aria-hidden', 'true');
    incoming.classList.add('is-active');
    incoming.setAttribute('aria-hidden', 'false');
    gsap.set(outgoing, { xPercent: 0, visibility: 'hidden' });
    gsap.set(incoming, { xPercent: 0, visibility: 'visible' });
    activeIndex = nextIndex;
    return;
  }

  busy = true;

  // Position incoming flush against the edge it enters from so there is never a seam gap.
  gsap.set(outgoing, { xPercent: 0, zIndex: 1, visibility: 'visible', pointerEvents: 'none' });
  gsap.set(incoming, { xPercent: 100 * direction, zIndex: 2, visibility: 'visible', pointerEvents: 'none' });

  const tl = gsap.timeline({
    onComplete() {
      outgoing.classList.remove('is-active');
      outgoing.setAttribute('aria-hidden', 'true');
      incoming.classList.add('is-active');
      incoming.setAttribute('aria-hidden', 'false');
      gsap.set(outgoing, { visibility: 'hidden', xPercent: 0, zIndex: 0 });
      gsap.set(incoming, { pointerEvents: 'auto', xPercent: 0, zIndex: 1 });
      activeIndex = nextIndex;
      busy = false;
    },
  });

  tl.to(outgoing, { xPercent: -100 * direction, duration: DURATION, ease: EASE }, 0).to(
    incoming,
    { xPercent: 0, duration: DURATION, ease: EASE },
    0
  );
}

document.querySelectorAll('[data-goto]').forEach((button) => {
  button.addEventListener('click', () => {
    transitionTo(Number(button.dataset.goto), Number(button.dataset.dir || 1));
  });
});
