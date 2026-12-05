/**
 * Contracting circular mask transition.
 *
 * The active view sits on top and shrinks its clip-path circle from half the viewport diagonal
 * down to zero, revealing the destination view beneath while a crisp hairline ring tracks the
 * closing aperture radius.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const START_DELAY = 0.4; // seconds before the aperture starts closing
const DURATION = 0.9; // seconds for the circle to contract to zero
const OUT_SCALE = 0.92; // subtle inward shrink on the departing view
const IN_SCALE = 1.05; // gentle settle scale on the revealed view
const EASE = 'none'; // steady contraction, mid-flight at every capture stop
// ---------------------------------------------------------------------------------------------

const views = [...document.querySelectorAll('[data-view]')];
const triggers = [...document.querySelectorAll('[data-trigger]')];
const ring = document.querySelector('[data-ring]');

let current = 0;
let busy = false;

const fullRadius = () => Math.hypot(window.innerWidth / 2, window.innerHeight / 2) + 4;

gsap.set(views[0], { zIndex: 2, scale: 1, clipPath: 'none', pointerEvents: 'auto' });
gsap.set(views[1], { zIndex: 1, scale: 1, clipPath: 'none', pointerEvents: 'none' });

function contractTo(nextIndex) {
  if (busy || nextIndex === current) return;
  busy = true;

  const outgoing = views[current];
  const incoming = views[nextIndex];
  const startR = fullRadius();
  const state = { radius: startR };

  gsap.set(incoming, { zIndex: 1, scale: IN_SCALE, clipPath: 'none', pointerEvents: 'none' });
  gsap.set(outgoing, { zIndex: 2, scale: 1, clipPath: `circle(${startR}px at 50% 50%)`, pointerEvents: 'none' });
  gsap.set(ring, { width: startR * 2, height: startR * 2, opacity: 1 });

  const tl = gsap.timeline({
    onComplete() {
      current = nextIndex;
      gsap.set(outgoing, { zIndex: 1, scale: 1, clipPath: 'none', pointerEvents: 'none' });
      gsap.set(incoming, { zIndex: 2, scale: 1, clipPath: 'none', pointerEvents: 'auto' });
      gsap.set(ring, { opacity: 0, width: 0, height: 0 });
      busy = false;
    },
  });

  tl.to(
    state,
    {
      radius: 0,
      duration: DURATION,
      ease: EASE,
      onUpdate() {
        const r = Math.max(0, state.radius);
        outgoing.style.clipPath = `circle(${r.toFixed(1)}px at 50% 50%)`;
        ring.style.width = `${(r * 2).toFixed(1)}px`;
        ring.style.height = `${(r * 2).toFixed(1)}px`;
      },
    },
    START_DELAY,
  );

  tl.to(outgoing, { scale: OUT_SCALE, duration: DURATION, ease: 'power2.in' }, START_DELAY);
  tl.to(incoming, { scale: 1, duration: DURATION, ease: 'power2.out' }, START_DELAY);
  tl.to(ring, { opacity: 0, duration: DURATION * 0.2, ease: 'power1.in' }, START_DELAY + DURATION * 0.8);
}

triggers.forEach((button) => {
  button.addEventListener('click', () => contractTo(current === 0 ? 1 : 0));
});
