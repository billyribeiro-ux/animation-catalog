/**
 * Split horizontal jaws transition.
 *
 * Upper and lower half-viewport shutters snap shut toward the horizontal center line,
 * hold briefly while the view underneath swaps, and part open with strong eased deceleration
 * while the incoming scene settles into place.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const CLOSE_DURATION = 0.82; // seconds for the jaws to snap shut toward center
const HOLD_DURATION = 0.16; // brief mechanical dwell while clamped shut
const OPEN_DURATION = 1.38; // seconds for the jaws to part with eased deceleration
const CLOSE_EASE = 'power3.in';
const OPEN_EASE = 'expo.out';
const CONTENT_SCALE = 1.06; // subtle zoom-out on the incoming view as jaws part
// ---------------------------------------------------------------------------------------------

const views = [...document.querySelectorAll('[data-view]')];
const jawTop = document.querySelector('[data-jaw-top]');
const jawBottom = document.querySelector('[data-jaw-bottom]');
const button = document.querySelector('[data-transition-btn]');

let activeIndex = 0;
let busy = false;

gsap.set(jawTop, { yPercent: -102 });
gsap.set(jawBottom, { yPercent: 102 });

function swapView(nextIndex) {
  views[activeIndex].classList.remove('is-active');
  views[nextIndex].classList.add('is-active');
  gsap.set(views[nextIndex], { scale: CONTENT_SCALE });
  activeIndex = nextIndex;
  button.textContent = activeIndex === 0 ? 'Engage Jaws · Next' : 'Engage Jaws · Back';
}

function runTransition() {
  if (busy) return;
  busy = true;
  const nextIndex = (activeIndex + 1) % views.length;

  const tl = gsap.timeline({
    onComplete() {
      busy = false;
    },
  });

  tl.to(jawTop, { yPercent: 0, duration: CLOSE_DURATION, ease: CLOSE_EASE }, 0)
    .to(jawBottom, { yPercent: 0, duration: CLOSE_DURATION, ease: CLOSE_EASE }, 0)
    .call(() => swapView(nextIndex), null, CLOSE_DURATION + HOLD_DURATION * 0.5)
    .to(jawTop, { yPercent: -102, duration: OPEN_DURATION, ease: OPEN_EASE }, CLOSE_DURATION + HOLD_DURATION)
    .to(jawBottom, { yPercent: 102, duration: OPEN_DURATION, ease: OPEN_EASE }, CLOSE_DURATION + HOLD_DURATION)
    .to(
      views[nextIndex],
      { scale: 1, duration: OPEN_DURATION, ease: OPEN_EASE, clearProps: 'transform' },
      CLOSE_DURATION + HOLD_DURATION
    );
}

button.addEventListener('click', runTransition);
