/**
 * Embossed light sweep serif: a dark-on-dark debossed serif wordmark catches a soft warm rim
 * light that glides slowly from left to right. The light is a moving background gradient
 * clipped to the letterforms with background-clip: text, laid over the embossed base copy.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SWEEP_PERIOD = 4.4; // seconds for one full left-to-right pass of the rim light
const START_PHASE = 0.28; // initial phase so the sheen enters the left letters on load
// ---------------------------------------------------------------------------------------------

const sheens = [...document.querySelectorAll('[data-sheen]')];
const readout = document.querySelector('[data-readout]');

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const startTime = performance.now();

function render(now) {
  const elapsed = (now - startTime) / 1000;
  const phase = reduced ? 0.5 : (START_PHASE + elapsed / SWEEP_PERIOD) % 1;
  // With background-size: 260%, 100% aligns the right edge (light on left) and 0% aligns left (light on right).
  const position = (1 - phase) * 100;

  for (let i = 0; i < sheens.length; i++) {
    sheens[i].style.backgroundPosition = `${position.toFixed(1)}% 0`;
  }

  readout.textContent = `SWEEP ${String(Math.round(phase * 100)).padStart(3, '0')}%`;
}

function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}

render(performance.now());
requestAnimationFrame(frame);
