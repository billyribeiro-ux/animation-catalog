/**
 * Difference split compare. The top image blends in mix-blend-mode difference over the proof
 * and is clipped to the left of a split; the split follows the pointer through a short
 * exponential lerp, so it glides rather than snapping. Identical pixels cancel to black and
 * disagreement lights up inverted.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FOLLOW = 0.16; // seconds the split takes to catch the pointer
const MIN = 0.04; // leftmost split, as a fraction of the plate
const MAX = 0.96; // rightmost split, as a fraction of the plate
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-compare]');
const pct = document.querySelector('[data-pct]');
const readout = document.querySelector('[data-readout]');

let target = 0.5;
let current = 0.5;

stage.addEventListener('pointermove', (event) => {
  const rect = stage.getBoundingClientRect();
  const x = (event.clientX - rect.left) / rect.width;
  target = Math.min(MAX, Math.max(MIN, x));
});

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  current += (target - current) * (1 - Math.exp(-dt / FOLLOW));
  const label = `Δ ${(current * 100).toFixed(1)}%`;
  stage.style.setProperty('--split', `${(current * 100).toFixed(2)}%`);
  pct.textContent = label;
  readout.textContent = label;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
