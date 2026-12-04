/**
 * Stacked colour-segment progress bar.
 *
 * A fixed bar across the top of the viewport is divided into one segment per chapter, each
 * with its own hue. The overall scroll fraction is divided evenly across the segments, and
 * each segment's fill sweeps left to right during its slice, so the colours light up in
 * sequence as the reader passes through the chapters.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SEGMENTS = 5; // one per chapter; keep in sync with the .seg elements
// ---------------------------------------------------------------------------------------------

const fills = [...document.querySelectorAll('[data-fill]')];
let shown = [];

function frame() {
  const range = document.documentElement.scrollHeight - window.innerHeight;
  const p = range > 0 ? Math.min(1, Math.max(0, window.scrollY / range)) : 0;
  for (let i = 0; i < SEGMENTS; i++) {
    const local = Math.min(1, Math.max(0, p * SEGMENTS - i));
    if (shown[i] !== local) {
      shown[i] = local;
      fills[i].style.transform = `scaleX(${local})`;
    }
  }
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
