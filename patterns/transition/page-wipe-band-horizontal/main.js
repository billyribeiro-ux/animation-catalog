/**
 * Horizontal color-band wipe: a full-height solid vermilion band sweeps across the viewport to
 * hide the route swap underneath, holds briefly, and sweeps away to uncover the incoming page.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const COVER_DURATION = 0.65; // seconds for the solid color band to sweep across the outgoing view
const HOLD = 0.1; // seconds held at full cover while the views swap underneath
const UNCOVER_DURATION = 1.15; // seconds for the band to wipe away and reveal the incoming view
const COVER_EASE = 'power2.inOut';
const UNCOVER_EASE = 'power1.out';
const BAND_LABELS = ['Edition 01', 'Edition 02'];
// ---------------------------------------------------------------------------------------------

const views = [...document.querySelectorAll('[data-view]')];
const band = document.querySelector('[data-band]');
const bandLabel = document.querySelector('[data-band-label]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let activeIndex = 0;
let busy = false;

function swapView(nextIndex) {
  views.forEach((view, index) => {
    const active = index === nextIndex;
    view.classList.toggle('is-active', active);
    view.setAttribute('aria-hidden', String(!active));
  });
  activeIndex = nextIndex;
}

function transitionTo(nextIndex, direction = 1) {
  if (busy || nextIndex === activeIndex) return;
  if (reduced) {
    swapView(nextIndex);
    return;
  }

  busy = true;
  bandLabel.textContent = BAND_LABELS[nextIndex];

  // Enter from left (-100) and exit right (+100) when moving forward; reverse when going back.
  gsap.set(band, { x: 0, xPercent: -100 * direction, visibility: 'visible', pointerEvents: 'auto' });

  const tl = gsap.timeline({
    onComplete() {
      gsap.set(band, { visibility: 'hidden', pointerEvents: 'none' });
      busy = false;
    },
  });

  tl.to(band, { xPercent: 0, duration: COVER_DURATION, ease: COVER_EASE }, 0)
    .call(() => swapView(nextIndex), null, COVER_DURATION + HOLD * 0.5)
    .to(
      band,
      { xPercent: 100 * direction, duration: UNCOVER_DURATION, ease: UNCOVER_EASE },
      COVER_DURATION + HOLD
    );
}

document.querySelectorAll('[data-goto]').forEach((button) => {
  button.addEventListener('click', () => {
    transitionTo(Number(button.dataset.goto), Number(button.dataset.dir || 1));
  });
});
