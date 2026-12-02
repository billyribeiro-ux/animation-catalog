/**
 * Zoom out, then in. The current view shrinks to a small card floating in a dark void, a
 * caption names where you are going, and the next view grows out of that same card to fill
 * the screen again. The corners round as a view shrinks and square off as it grows, so each
 * one reads as a physical sheet.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const OUT = 0.8; // seconds for the current view to shrink away
const IN = 1.0; // seconds for the next view to grow to full size
const FADE = 0.16; // seconds of cross-fade where one view hands over to the other
const MIN = 0.24; // scale of a view at the moment of hand-over
const RADIUS = 64; // pixel corner radius at the moment of hand-over
const EASE_OUT = 'power2.inOut';
const EASE_IN = 'power3.inOut';
// ---------------------------------------------------------------------------------------------

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const stage = document.querySelector('.stage');
const views = Object.fromEntries([...stage.querySelectorAll('[data-view]')].map((view) => [view.dataset.view, view]));
const label = document.querySelector('.label');
const CAPTIONS = { cliff: '01 · Cliff House', baths: '02 · Tidal Baths' };

let current = 'cliff';
let moving = false;

function goTo(name) {
  if (moving || !views[name] || name === current) return;
  moving = true;
  const from = views[current];
  const to = views[name];
  const out = reduceMotion ? 0 : OUT;
  const inside = reduceMotion ? 0 : IN;
  const swap = out - FADE / 2; // the moment one view hands over to the other

  // The next view waits at the small size, invisible, until the hand-over.
  label.textContent = CAPTIONS[name];
  to.hidden = false;
  gsap.set(to, { zIndex: 3, scale: MIN, borderRadius: RADIUS, autoAlpha: 0 });
  gsap.set(from, { zIndex: 2 });

  gsap
    .timeline({
      onComplete() {
        from.hidden = true;
        moving = false;
      },
    })
    .to(from, { scale: MIN, borderRadius: RADIUS, duration: out, ease: EASE_OUT }, 0)
    .to(from, { autoAlpha: 0, duration: FADE }, swap)
    .fromTo(label, { autoAlpha: 0, y: 12 }, { autoAlpha: 1, y: 0, duration: 0.3, ease: 'power2.out' }, out * 0.7)
    .to(to, { autoAlpha: 1, duration: FADE }, swap)
    .to(to, { scale: 1, borderRadius: 0, duration: inside, ease: EASE_IN }, swap)
    .to(label, { autoAlpha: 0, duration: 0.3, ease: 'power1.out' }, swap + FADE + 0.2);
  current = name;
}

stage.addEventListener('click', (event) => {
  const trigger = event.target.closest('[data-go]');
  if (trigger) goTo(trigger.dataset.go);
});
