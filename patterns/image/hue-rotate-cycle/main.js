/**
 * Hue-rotate cycle: one rAF loop turns the filter's hue-rotate through a full 360 degrees on
 * a fixed period. A small source thumbnail keeps the unfiltered image on screen, and a
 * spectrum strip with a moving marker plus a live readout report where the wheel is.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PERIOD = 6; // seconds for one full 360° tour of the wheel
const SATURATION = 1.12; // constant saturation boost so the colours stay rich
// ---------------------------------------------------------------------------------------------

const img = document.querySelector('.stage img');
const marker = document.querySelector('[data-marker]');
const readout = document.querySelector('[data-readout]');

function frame(now) {
  const t = now / 1000; // rAF hands us milliseconds
  const hue = ((t % PERIOD) / PERIOD) * 360;
  img.style.filter = `hue-rotate(${hue.toFixed(1)}deg) saturate(${SATURATION})`;
  marker.style.left = `${((hue / 360) * 100).toFixed(2)}%`;
  readout.textContent = `hue-rotate(${String(Math.round(hue)).padStart(3, '0')}°)`;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
