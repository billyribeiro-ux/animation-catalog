/**
 * Scale-down & fade page transition: the outgoing view recedes inward into a dark stage while
 * rounding its corners and fading out, as the incoming view fades in cleanly over it.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const OUT_DURATION = 1.65; // seconds for the outgoing page to scale down and fade away
const IN_DELAY = 0.78; // seconds before the incoming page begins fading in over the receding one
const IN_DURATION = 1.12; // seconds for the incoming page to reach full opacity
const END_SCALE = 0.76; // target scale of the receding outgoing view
const END_RADIUS = 28; // corner radius in px as the outgoing view pulls away from viewport edges
const SCALE_EASE = 'power2.out';
const FADE_EASE = 'power2.in';
// ---------------------------------------------------------------------------------------------

const views = [...document.querySelectorAll('[data-view]')];
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let activeIndex = 0;
let busy = false;

function transitionTo(nextIndex) {
  if (busy || nextIndex === activeIndex) return;

  const outgoing = views[activeIndex];
  const incoming = views[nextIndex];

  if (reduced) {
    outgoing.classList.remove('is-active');
    outgoing.setAttribute('aria-hidden', 'true');
    incoming.classList.add('is-active');
    incoming.setAttribute('aria-hidden', 'false');
    gsap.set(outgoing, { visibility: 'hidden', opacity: 0, scale: 1, borderRadius: 0 });
    gsap.set(incoming, { visibility: 'visible', opacity: 1, scale: 1, borderRadius: 0 });
    activeIndex = nextIndex;
    return;
  }

  busy = true;

  gsap.set(outgoing, {
    zIndex: 1,
    visibility: 'visible',
    pointerEvents: 'none',
    opacity: 1,
    scale: 1,
    borderRadius: 0,
  });
  gsap.set(incoming, {
    zIndex: 2,
    visibility: 'visible',
    pointerEvents: 'none',
    opacity: 0,
    scale: 1,
    borderRadius: 0,
  });

  const tl = gsap.timeline({
    onComplete() {
      outgoing.classList.remove('is-active');
      outgoing.setAttribute('aria-hidden', 'true');
      incoming.classList.add('is-active');
      incoming.setAttribute('aria-hidden', 'false');
      gsap.set(outgoing, { visibility: 'hidden', opacity: 0, scale: 1, borderRadius: 0, zIndex: 0 });
      gsap.set(incoming, { pointerEvents: 'auto', opacity: 1, scale: 1, zIndex: 1 });
      activeIndex = nextIndex;
      busy = false;
    },
  });

  // Shrink the outgoing page quickly so the recessed frame reads clearly before it dissolves.
  tl.to(
    outgoing,
    { scale: END_SCALE, borderRadius: END_RADIUS, duration: OUT_DURATION, ease: SCALE_EASE },
    0
  )
    .to(outgoing, { opacity: 0, duration: OUT_DURATION, ease: FADE_EASE }, 0)
    .to(incoming, { opacity: 1, duration: IN_DURATION, ease: 'power2.inOut' }, IN_DELAY);
}

document.querySelectorAll('[data-goto]').forEach((button) => {
  button.addEventListener('click', () => transitionTo(Number(button.dataset.goto)));
});
