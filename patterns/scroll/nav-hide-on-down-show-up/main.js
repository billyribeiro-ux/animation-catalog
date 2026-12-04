/**
 * Nav hide-on-down, show-on-up: the fixed header translates out of the viewport when
 * the reader scrolls committedly downward and slides back the moment the scroll
 * reverses, with a dead zone (hysteresis) so wheel jitter never makes it flinch.
 * Near the top of the page it always stays visible, and a reading hairline rides on
 * its lower edge. Plain scroll events; works with programmatic window.scrollTo too.
 */

// --- Tunables ---------------------------------------------------------------------------------
const HIDE_AFTER = 140; // px of page below which the header never hides
const HIDE_DELTA = 4; // px of committed downward travel before hiding
const SHOW_DELTA = -4; // px of committed upward travel before showing
// ---------------------------------------------------------------------------------------------

const header = document.querySelector('[data-header]');
const progress = document.querySelector('[data-progress]');

let lastY = window.scrollY;

function onScroll() {
  const y = window.scrollY;
  const dy = y - lastY;

  const doc = document.documentElement;
  const max = doc.scrollHeight - window.innerHeight;
  progress.style.transform = `scaleX(${max > 0 ? Math.min(1, Math.max(0, y / max)) : 0})`;

  if (y < HIDE_AFTER) {
    header.classList.remove('is-hidden');
  } else if (dy > HIDE_DELTA) {
    header.classList.add('is-hidden');
  } else if (dy < SHOW_DELTA) {
    header.classList.remove('is-hidden');
  }

  lastY = y;
}

window.addEventListener('scroll', onScroll, { passive: true });
onScroll();
