/**
 * Cross-zoom with the View Transitions API.
 *
 * Swapping views inside `document.startViewTransition` lets us choreograph the root pair
 * instead of the default crossfade: the outgoing snapshot recedes (scales down) and fades
 * while the incoming snapshot arrives from slightly too close (scale 1.12) and settles to
 * rest. The two moves overlap, so mid-flight the old page is visibly shrinking away beneath
 * the page that is scaling into place.
 */

// --- Tunables ---------------------------------------------------------------------------------
const ZOOM_DURATION = 2.3; // seconds from click to settled view
const ZOOM_EASE = 'cubic-bezier(0.62, 0.04, 0.3, 0.96)'; // shared curve of both moves
const RECEDE_SCALE = 0.8; // how far the outgoing view shrinks
const ARRIVE_SCALE = 1.12; // how close the incoming view starts
// ---------------------------------------------------------------------------------------------

const root = document.documentElement;
root.style.setProperty('--zoom-duration', `${ZOOM_DURATION}s`);
root.style.setProperty('--zoom-ease', ZOOM_EASE);
root.style.setProperty('--recede-scale', String(RECEDE_SCALE));
root.style.setProperty('--arrive-scale', String(ARRIVE_SCALE));

const views = {
  index: document.querySelector('[data-view="index"]'),
  specimen: document.querySelector('[data-view="specimen"]'),
};

const runTransition = (swap) => {
  if (!document.startViewTransition) {
    swap();
    return;
  }
  const t = document.startViewTransition(swap);
  t.ready.catch(() => {});
  t.finished.catch(() => {});
};

const go = (name) => {
  runTransition(() => {
    views.index.hidden = name !== 'index';
    views.specimen.hidden = name !== 'specimen';
  });
};

document.querySelectorAll('[data-go]').forEach((button) => {
  button.addEventListener('click', () => go(button.dataset.go));
});
