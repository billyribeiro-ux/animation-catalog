/**
 * Vertical curtain with the View Transitions API.
 *
 * Both views are full-viewport sheets. Inside `document.startViewTransition` we swap which
 * sheet is visible, then the root pair is choreographed by hand: the outgoing snapshot
 * translates up and out of the viewport while the incoming snapshot rises from below with the
 * same duration and easing, so their edges stay locked together and read as one continuous
 * sheet sliding up. The lime page background shows through the sub-pixel seam between them
 * and rides along as an accent hairline.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CURTAIN_DURATION = 2.3; // seconds the sheet takes to cross the viewport
const CURTAIN_EASE = 'cubic-bezier(0.8, 0, 0.14, 1)'; // strong in-out, like a lift
// ---------------------------------------------------------------------------------------------

const root = document.documentElement;
root.style.setProperty('--curtain-duration', `${CURTAIN_DURATION}s`);
root.style.setProperty('--curtain-ease', CURTAIN_EASE);

const views = {
  cover: document.querySelector('[data-view="cover"]'),
  programme: document.querySelector('[data-view="programme"]'),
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
    views.cover.hidden = name !== 'cover';
    views.programme.hidden = name !== 'programme';
  });
};

document.querySelectorAll('[data-go]').forEach((button) => {
  button.addEventListener('click', () => go(button.dataset.go));
});
