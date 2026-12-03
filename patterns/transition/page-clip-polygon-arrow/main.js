/**
 * Arrow polygon clip-path page transition.
 * A five-point chevron polygon sweeps across the viewport from left to right to reveal
 * the incoming page.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.85;
const TIP_LEAD = 28; // percentage width the arrow tip leads the top and bottom corners
const EASE = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const views = [...document.querySelectorAll('[data-view]')];
const triggers = [...document.querySelectorAll('[data-transition]')];

let active = 0;
let busy = false;

gsap.set(views[0], { zIndex: 2, clipPath: 'none' });
gsap.set(views[1], { zIndex: 1, clipPath: 'none' });

function arrowPolygon(progress) {
  const tip = Math.max(0, Math.min(100, progress * (100 + TIP_LEAD)));
  const edge = Math.max(0, Math.min(100, progress * (100 + TIP_LEAD) - TIP_LEAD));
  return `polygon(0% 0%, ${edge.toFixed(2)}% 0%, ${tip.toFixed(2)}% 50%, ${edge.toFixed(2)}% 100%, 0% 100%)`;
}

function transition() {
  if (busy) return;
  busy = true;

  const current = views[active];
  const nextIndex = (active + 1) % views.length;
  const next = views[nextIndex];

  gsap.set(current, { zIndex: 1, clipPath: 'none' });
  gsap.set(next, { zIndex: 2, clipPath: arrowPolygon(0) });

  const state = { progress: 0 };
  gsap.to(state, {
    progress: 1,
    duration: DURATION,
    ease: EASE,
    onUpdate: () => {
      next.style.clipPath = arrowPolygon(state.progress);
    },
    onComplete: () => {
      next.style.clipPath = 'none';
      active = nextIndex;
      busy = false;
    },
  });
}

triggers.forEach((btn) => btn.addEventListener('click', transition));
