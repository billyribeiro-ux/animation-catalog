/**
 * Frosted glass blur wipe.
 *
 * A synchronized clip-path exposes a pre-blurred duplicate of the photograph directly beneath a
 * translucent glass pane overlay with specular edge highlights and etched grain. Driven on a pure
 * wall-clock loop so the pane glides continuously left-to-right at a steady speed.
 */

// --- Tunables ---------------------------------------------------------------------------------
const GLIDE_DURATION = 4.4; // seconds for one full left-to-right pass of the frosted pane
const PANE_WIDTH = 26; // percentage of frame width occupied by the frosted glass pane
const WARMUP = 0.78; // seconds offset on load so frame 0 opens with the pane clearly over the plate
// ---------------------------------------------------------------------------------------------

const frameEl = document.querySelector('[data-frame]');
const blurLayer = document.querySelector('[data-blur-layer]');
const pane = document.querySelector('[data-pane]');
const coordEl = document.querySelector('[data-coord]');
const badgeEl = document.querySelector('[data-badge]');

pane.style.width = `${PANE_WIDTH}%`;
const startWall = performance.now() / 1000;

function render(wallSec) {
  const t = ((wallSec - startWall + WARMUP) % GLIDE_DURATION) / GLIDE_DURATION;
  const rawLeft = -PANE_WIDTH + t * (100 + PANE_WIDTH);
  const clipLeft = Math.max(0, Math.min(100, rawLeft));
  const clipRight = Math.max(0, Math.min(100, 100 - (rawLeft + PANE_WIDTH)));

  blurLayer.style.clipPath = `inset(0 ${clipRight.toFixed(2)}% 0 ${clipLeft.toFixed(2)}%)`;

  const frameW = frameEl.clientWidth || 1000;
  const pxLeft = (rawLeft / 100) * frameW;
  pane.style.transform = `translate3d(${pxLeft.toFixed(2)}px, 0, 0)`;

  const centerPct = Math.max(0, Math.min(100, Math.round(rawLeft + PANE_WIDTH * 0.5)));
  const padded = String(centerPct).padStart(3, '0');
  coordEl.textContent = `${padded}%`;
  badgeEl.textContent = `FROST · ${padded}%`;
}

render(performance.now() / 1000);

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
