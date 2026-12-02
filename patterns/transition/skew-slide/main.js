/**
 * Skewed slide transition between two full-viewport views.
 *
 * Both views lean into the horizontal travel with a synchronized skewX and slight scale drop
 * so the slanted seam between them stays visible mid-flight, then straighten crisply on arrival.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.15; // total seconds for the skewed slide
const SKEW_DEG = 13; // peak horizontal shear in degrees at mid-flight
const SLIDE_SCALE = 0.91; // scale during transit so the skewed edges read clearly
const GAP_PERCENT = 108; // horizontal travel percent (>100 leaves a clean dark seam)
const EASE = 'power3.inOut';
// ---------------------------------------------------------------------------------------------

const views = [...document.querySelectorAll('[data-view]')];
const triggers = [...document.querySelectorAll('[data-trigger]')];

let current = 0;
let busy = false;

gsap.set(views[0], { xPercent: 0, skewX: 0, scale: 1, zIndex: 2, pointerEvents: 'auto' });
gsap.set(views[1], { xPercent: GAP_PERCENT, skewX: 0, scale: 1, zIndex: 1, pointerEvents: 'none' });

function transitionTo(nextIndex) {
  if (busy || nextIndex === current) return;
  busy = true;

  const dir = nextIndex > current ? 1 : -1;
  const outgoing = views[current];
  const incoming = views[nextIndex];
  const outImg = outgoing.querySelector('[data-parallax]');
  const inImg = incoming.querySelector('[data-parallax]');
  const shear = -dir * SKEW_DEG;

  gsap.set(incoming, {
    xPercent: dir * GAP_PERCENT,
    skewX: shear * 0.5,
    scale: SLIDE_SCALE,
    zIndex: 3,
    pointerEvents: 'none',
  });
  gsap.set(outgoing, { zIndex: 2, pointerEvents: 'none' });
  gsap.set(inImg, { xPercent: dir * 6 });

  const tl = gsap.timeline({
    onComplete() {
      current = nextIndex;
      gsap.set(outgoing, { skewX: 0, scale: 1, zIndex: 1 });
      gsap.set(incoming, { zIndex: 2, pointerEvents: 'auto' });
      busy = false;
    },
  });

  // Slide both views across the stage with a brief slanted gap between them.
  tl.to(outgoing, { xPercent: -dir * GAP_PERCENT, duration: DURATION, ease: EASE }, 0);
  tl.to(incoming, { xPercent: 0, duration: DURATION, ease: EASE }, 0);

  // Ramp skew and scale pull into peak velocity, then straighten cleanly into rest.
  tl.to(outgoing, { skewX: shear, scale: SLIDE_SCALE, duration: DURATION * 0.45, ease: 'power2.out' }, 0);
  tl.to(incoming, { skewX: shear, scale: SLIDE_SCALE, duration: DURATION * 0.45, ease: 'power2.out' }, 0);
  tl.to(incoming, { skewX: 0, scale: 1, duration: DURATION * 0.55, ease: 'power3.out' }, DURATION * 0.45);

  // Subtle counter-parallax on the imagery enhances forward momentum.
  tl.to(outImg, { xPercent: -dir * 6, duration: DURATION, ease: EASE }, 0);
  tl.to(inImg, { xPercent: 0, duration: DURATION, ease: 'power3.out' }, 0);
}

triggers.forEach((button) => {
  button.addEventListener('click', () => transitionTo(current === 0 ? 1 : 0));
});
