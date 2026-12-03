/**
 * Saturation breathe: one rAF loop drives the saturate filter along a sine wave between a
 * muted floor and a vivid ceiling. A readout and a small breath bar report the current
 * value, so the state of the wave is legible even between the extremes.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PERIOD = 3.5; // seconds for one full breath (muted → vivid → muted)
const SAT_MUTED = 0.25; // saturation at the bottom of the breath
const SAT_VIVID = 1.35; // saturation at the top of the breath (kept low enough that the artwork never clips)
// ---------------------------------------------------------------------------------------------

const img = document.querySelector('.frame img');
const fill = document.querySelector('[data-fill]');
const readout = document.querySelector('[data-readout]');

function frame(now) {
  const t = now / 1000; // rAF hands us milliseconds
  const wave = 0.5 + 0.5 * Math.sin((t * Math.PI * 2) / PERIOD - Math.PI / 2);
  const sat = SAT_MUTED + (SAT_VIVID - SAT_MUTED) * wave;
  img.style.filter = `saturate(${sat.toFixed(3)})`;
  fill.style.transform = `scaleX(${wave.toFixed(3)})`;
  readout.textContent = `saturate(${sat.toFixed(2)})`;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
