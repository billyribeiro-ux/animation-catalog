/**
 * Full-cover slide-away page transition.
 * The outgoing page sits above the incoming page and slides completely off the top edge,
 * uncovering the next page as it settles from a slight zoom.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.85;
const EASE = 'power3.inOut';
const UNDER_SCALE = 1.06;
// ---------------------------------------------------------------------------------------------

const pages = [...document.querySelectorAll('[data-page]')];
const triggers = [...document.querySelectorAll('[data-transition]')];

let active = 0;
let busy = false;

gsap.set(pages[0], { zIndex: 2, yPercent: 0, scale: 1 });
gsap.set(pages[1], { zIndex: 1, yPercent: 0, scale: 1 });

function transition() {
  if (busy) return;
  busy = true;
  const current = pages[active];
  const nextIndex = (active + 1) % pages.length;
  const next = pages[nextIndex];

  gsap.set(current, { zIndex: 2, yPercent: 0, scale: 1 });
  gsap.set(next, { zIndex: 1, yPercent: 0, scale: UNDER_SCALE });

  const tl = gsap.timeline({
    onComplete: () => {
      gsap.set(current, { zIndex: 1, yPercent: 0, scale: 1 });
      gsap.set(next, { zIndex: 2, yPercent: 0, scale: 1 });
      active = nextIndex;
      busy = false;
    },
  });

  tl.to(current, { yPercent: -100, duration: DURATION, ease: EASE }, 0).to(
    next,
    { scale: 1, duration: DURATION, ease: EASE },
    0
  );
}

triggers.forEach((btn) => btn.addEventListener('click', transition));
