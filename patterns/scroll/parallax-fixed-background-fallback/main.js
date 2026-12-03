/**
 * Fixed-attachment fallback.
 *
 * `background-attachment: fixed` janks or does nothing on touch devices, so the fallback
 * keeps the photograph in an oversized layer inside each fixture section and translates it
 * by a fraction (FACTOR) of the scroll instead: at 1.0 the image would sit perfectly still
 * in the viewport, at 0.70 it stays nearly fixed while panning gently — the fixed look with
 * a little life in it. An rAF loop only touches the DOM when the scroll has changed.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FACTOR = 0.7; // share of scroll speed the background pans at; 1.0 is a true fixed look
// ---------------------------------------------------------------------------------------------

const fixtures = [...document.querySelectorAll('[data-fixture]')].map((fixture) => ({
  bg: fixture.querySelector('.fixture-bg'),
}));

let lastY = -1;

function frame() {
  const y = window.scrollY;
  if (y !== lastY) {
    lastY = y;
    for (const { bg } of fixtures) {
      const top = bg.parentElement.getBoundingClientRect().top;
      bg.style.transform = `translate3d(0, ${(-top * FACTOR).toFixed(1)}px, 0)`;
    }
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
