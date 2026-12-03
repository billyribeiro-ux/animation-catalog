/**
 * Clip-path inset collapse page transition.
 * The outgoing cover collapses its bottom inset from 0% to 100%, sweeping upward to reveal
 * the incoming page positioned beneath it.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.85;
const EASE = 'power3.inOut';
const UNDER_SCALE = 1.05;
// ---------------------------------------------------------------------------------------------

const views = [...document.querySelectorAll('[data-view]')];
const triggers = [...document.querySelectorAll('[data-transition]')];

let active = 0;
let busy = false;

gsap.set(views[0], { zIndex: 2, clipPath: 'inset(0% 0% 0% 0%)', scale: 1 });
gsap.set(views[1], { zIndex: 1, clipPath: 'inset(0% 0% 0% 0%)', scale: 1 });

function transition() {
  if (busy) return;
  busy = true;
  const current = views[active];
  const nextIndex = (active + 1) % views.length;
  const next = views[nextIndex];

  gsap.set(current, { zIndex: 2, clipPath: 'inset(0% 0% 0% 0%)', scale: 1 });
  gsap.set(next, { zIndex: 1, clipPath: 'inset(0% 0% 0% 0%)', scale: UNDER_SCALE });

  const tl = gsap.timeline({
    onComplete: () => {
      gsap.set(current, { zIndex: 1, clipPath: 'inset(0% 0% 0% 0%)', scale: 1 });
      gsap.set(next, { zIndex: 2, clipPath: 'inset(0% 0% 0% 0%)', scale: 1 });
      active = nextIndex;
      busy = false;
    },
  });

  tl.to(current, { clipPath: 'inset(0% 0% 100% 0%)', duration: DURATION, ease: EASE }, 0).to(
    next,
    { scale: 1, duration: DURATION, ease: EASE },
    0
  );
}

triggers.forEach((btn) => btn.addEventListener('click', transition));
