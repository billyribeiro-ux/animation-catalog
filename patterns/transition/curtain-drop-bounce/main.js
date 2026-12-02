/**
 * Curtain drop bounce.
 *
 * A weighted color curtain drops from the top viewport edge with physical bounce easing, holds a
 * centered beat while displaying an embossed monogram logo mark and swapping the underlying view,
 * then lifts cleanly back above the top edge to reveal the incoming scene.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DROP_DURATION = 0.72; // seconds for the weighted curtain to drop and bounce at bottom
const HOLD_DURATION = 0.62; // seconds the curtain rests with the logo mark displayed
const LIFT_DURATION = 0.62; // seconds for the curtain to lift back off-screen
const DROP_EASE = 'bounce.out';
const LIFT_EASE = 'power3.inOut';
// ---------------------------------------------------------------------------------------------

const views = [...document.querySelectorAll('[data-view]')];
const curtain = document.querySelector('[data-curtain]');
const emblem = document.querySelector('[data-emblem]');
const trigger = document.querySelector('[data-trigger]');
const label = document.querySelector('[data-label]');
const tag = document.querySelector('[data-tag]');

const COPY = [
  { tag: 'Act I · Autumn Atelier', button: 'Drop Curtain · Winter Act' },
  { tag: 'Act II · Winter Nocturne', button: 'Drop Curtain · Autumn Act' },
];

gsap.set(curtain, { y: 0, yPercent: -105, autoAlpha: 1 });

let activeIndex = 0;
let busy = false;

function activateView(index) {
  views.forEach((view, i) => {
    view.classList.toggle('is-active', i === index);
  });
  tag.textContent = COPY[index].tag;
  label.textContent = COPY[index].button;
}

function runCurtain() {
  if (busy) return;
  busy = true;

  const nextIndex = (activeIndex + 1) % views.length;
  const incoming = views[nextIndex];
  const holdStart = DROP_DURATION;
  const liftStart = holdStart + HOLD_DURATION;

  gsap.set(curtain, { y: 0, yPercent: -105, autoAlpha: 1 });
  gsap.set(emblem, { opacity: 0, scale: 0.9, y: -12 });

  const tl = gsap.timeline({
    onComplete() {
      activeIndex = nextIndex;
      busy = false;
    },
  });

  // 1. Weighted curtain drops from top edge with physical bounce settle
  tl.to(curtain, { yPercent: 0, duration: DROP_DURATION, ease: DROP_EASE }, 0);

  // 2. Centered emblem appears during the hold beat while the scene swaps underneath
  tl.to(
    emblem,
    { opacity: 1, scale: 1, y: 0, duration: 0.34, ease: 'power2.out' },
    DROP_DURATION * 0.42,
  );
  tl.call(
    () => {
      activateView(nextIndex);
      gsap.set(incoming, { y: 20, opacity: 0.88 });
    },
    [],
    holdStart + HOLD_DURATION * 0.4,
  );

  // 3. Emblem tucks away and curtain lifts to unveil the new view
  tl.to(emblem, { opacity: 0, y: -16, duration: 0.22, ease: 'power2.in' }, liftStart - 0.14);
  tl.to(curtain, { yPercent: -105, duration: LIFT_DURATION, ease: LIFT_EASE }, liftStart);
  tl.to(incoming, { y: 0, opacity: 1, duration: LIFT_DURATION, ease: 'power3.out' }, liftStart + 0.08);
}

trigger.addEventListener('click', runCurtain);
