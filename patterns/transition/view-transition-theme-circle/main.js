/**
 * Circular theme wipe with the View Transitions API.
 *
 * The toggle stores its own viewport position in custom properties before the transition
 * starts. Inside `document.startViewTransition` only the `dark` class flips; the old view is
 * held still while the new view is revealed through a `clip-path` circle that grows from the
 * button, so the theme visibly spreads from the switch that caused it. Clicking again wipes
 * back from the same origin.
 */

// --- Tunables ---------------------------------------------------------------------------------
const WIPE_DURATION = 2.4; // seconds the circle takes to cover the viewport
const WIPE_EASE = 'cubic-bezier(0.6, 0, 0.28, 1)'; // growth curve of the circle
// ---------------------------------------------------------------------------------------------

const root = document.documentElement;
const toggle = document.querySelector('[data-theme-toggle]');
const label = document.querySelector('[data-toggle-label]');
let dark = false;

root.style.setProperty('--wipe-duration', `${WIPE_DURATION}s`);
root.style.setProperty('--wipe-ease', WIPE_EASE);

const setOrigin = (x, y) => {
  root.style.setProperty('--wipe-x', `${Math.round(x)}px`);
  root.style.setProperty('--wipe-y', `${Math.round(y)}px`);
  // A circle of this radius, drawn from the click, reaches the farthest corner of the screen.
  root.style.setProperty(
    '--wipe-r',
    `${Math.round(Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)))}px`
  );
};

toggle.addEventListener('click', (event) => {
  dark = !dark;
  const box = toggle.getBoundingClientRect();
  const x = event.clientX || box.left + box.width / 2;
  const y = event.clientY || box.top + box.height / 2;
  setOrigin(x, y);
  const swap = () => {
    root.classList.toggle('dark', dark);
    label.textContent = dark ? 'Light' : 'Dark';
  };
  if (!document.startViewTransition) {
    swap();
    return;
  }
  const t = document.startViewTransition(swap);
  t.ready.catch(() => {});
  t.finished.catch(() => {});
});
