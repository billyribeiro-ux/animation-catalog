/**
 * CSS scroll-snap horizontal panels. All the motion behaviour is native CSS: the scroller is
 * `scroll-snap-type: x mandatory` and each full-width panel is `scroll-snap-align: start`
 * with `scroll-snap-stop: always`, so touch and horizontal wheel input snap cleanly. A few
 * plain-JS lines copy the page's own scroll progress into the scroller, because a nested
 * scroller never moves when only the window scrolls — this is also how headless capture
 * drives the sequence. The chapter readout tracks the scroller's snap position.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CHAPTERS = 5; // panels in the guide
// ---------------------------------------------------------------------------------------------

const run = document.querySelector('[data-run]');
const scroller = document.querySelector('[data-scroller]');
const readout = document.querySelector('[data-readout]');

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function sync() {
  const range = run.offsetHeight - window.innerHeight;
  const progress = range > 0 ? clamp(-run.getBoundingClientRect().top / range, 0, 1) : 0;
  const max = Math.max(1, scroller.scrollWidth - scroller.clientWidth);
  scroller.scrollLeft = progress * max;
  const chapter = clamp(Math.round(progress * (CHAPTERS - 1)) + 1, 1, CHAPTERS);
  readout.textContent = `Chapter ${String(chapter).padStart(2, '0')} / ${String(CHAPTERS).padStart(2, '0')}`;
}

window.addEventListener('scroll', sync, { passive: true });
window.addEventListener('resize', sync);
sync();
