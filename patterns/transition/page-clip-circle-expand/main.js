/**
 * Circular clip-path expansion page transition.
 * Clicking the trigger expands the incoming page from the exact click coordinates to the
 * farthest viewport corner.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.85;
const EASE = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const views = [...document.querySelectorAll('[data-view]')];
const triggers = [...document.querySelectorAll('[data-transition]')];

let active = 0;
let busy = false;

gsap.set(views[0], { zIndex: 2, clipPath: 'none' });
gsap.set(views[1], { zIndex: 1, clipPath: 'none' });

function transition(event) {
  if (busy) return;
  busy = true;

  const rect = event.currentTarget.getBoundingClientRect();
  const cx = event.clientX || rect.left + rect.width / 2;
  const cy = event.clientY || rect.top + rect.height / 2;
  const maxRadius = Math.hypot(
    Math.max(cx, window.innerWidth - cx),
    Math.max(cy, window.innerHeight - cy)
  );

  const current = views[active];
  const nextIndex = (active + 1) % views.length;
  const next = views[nextIndex];

  gsap.set(current, { zIndex: 1, clipPath: 'none' });
  gsap.set(next, { zIndex: 2, clipPath: `circle(0px at ${cx}px ${cy}px)` });

  const state = { radius: 0 };
  gsap.to(state, {
    radius: maxRadius,
    duration: DURATION,
    ease: EASE,
    onUpdate: () => {
      next.style.clipPath = `circle(${state.radius.toFixed(1)}px at ${cx}px ${cy}px)`;
    },
    onComplete: () => {
      next.style.clipPath = 'none';
      active = nextIndex;
      busy = false;
    },
  });
}

triggers.forEach((btn) => btn.addEventListener('click', transition));
