/**
 * Duotone invert wipe bar.
 *
 * A narrow vertical clip-path band reveals a pixel-aligned high-contrast duotone negative
 * duplicate of the monochrome photograph, sweeping continuously left-to-right on a pure
 * wall-clock loop.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SWEEP_DURATION = 4.0; // seconds for one full left-to-right pass across the plate
const BAR_WIDTH = 13; // percentage of the plate width occupied by the inversion bar
const WARMUP = 0.72; // seconds offset on load so the bar opens cleanly inside the frame
// ---------------------------------------------------------------------------------------------

const plate = document.querySelector('[data-plate]');
const invertImg = document.querySelector('[data-invert]');
const rail = document.querySelector('[data-rail]');
const coordEl = document.querySelector('[data-coord]');
const tagEl = document.querySelector('[data-tag]');

rail.style.width = `${BAR_WIDTH}%`;
const startWall = performance.now() / 1000;

function render(wallSec) {
  const t = ((wallSec - startWall + WARMUP) % SWEEP_DURATION) / SWEEP_DURATION;
  // Travel from just off the left edge (-BAR_WIDTH) to just past the right edge (100%).
  const rawLeft = -BAR_WIDTH + t * (100 + BAR_WIDTH);
  const clipLeft = Math.max(0, Math.min(100, rawLeft));
  const clipRight = Math.max(0, Math.min(100, 100 - (rawLeft + BAR_WIDTH)));

  invertImg.style.clipPath = `inset(0 ${clipRight.toFixed(2)}% 0 ${clipLeft.toFixed(2)}%)`;

  const plateW = plate.clientWidth || 1000;
  const pxLeft = (rawLeft / 100) * plateW;
  rail.style.transform = `translate3d(${pxLeft.toFixed(2)}px, 0, 0)`;

  const centerPct = Math.max(0, Math.min(100, Math.round(rawLeft + BAR_WIDTH * 0.5)));
  const padded = String(centerPct).padStart(3, '0');
  coordEl.textContent = `X ${padded}%`;
  tagEl.textContent = `INV ${padded}`;
}

render(performance.now() / 1000);

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
