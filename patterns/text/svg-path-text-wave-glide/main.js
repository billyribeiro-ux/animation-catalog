/**
 * TextPath glide. A sentence repeated six times sits on a sine path longer than the
 * viewport; startOffset walks backwards at a constant speed and wraps by exactly one
 * repetition's rendered length, so the loop is seamless — no jump, no seam.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SPEED = 70; // px per second the sentence drifts along the path
// ---------------------------------------------------------------------------------------------

const tp = document.querySelector('[data-tp]');
const probe = document.querySelector('[data-measure]');
let unit = 1;

function frame(now) {
  const t = now / 1000;
  tp.setAttribute('startOffset', (-(t * SPEED) % unit).toFixed(1));
  requestAnimationFrame(frame);
}

document.fonts.ready.then(() => {
  unit = probe.getComputedTextLength();
  requestAnimationFrame(frame);
});
