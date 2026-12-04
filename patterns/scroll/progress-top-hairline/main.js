/**
 * Top hairline progress bar.
 *
 * A 2px accent line is fixed to the top edge of the viewport and swept with scaleX, so the
 * scroll never triggers layout. The displayed value trails the real scroll through a gentle
 * lerp, which smooths out wheel jumps without ever feeling detached from the hand.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SMOOTH = 0.22; // per-frame lerp factor: 1 tracks the scroll exactly, lower is lazier
// ---------------------------------------------------------------------------------------------

const bar = document.querySelector('[data-hairline]');

let target = 0;
let shown = -1;

function readScroll() {
  const range = document.documentElement.scrollHeight - window.innerHeight;
  target = range > 0 ? Math.min(1, Math.max(0, window.scrollY / range)) : 0;
}

function frame() {
  readScroll();
  shown += (target - shown) * SMOOTH;
  // Snap the last sliver of the lerp so the ends are exact.
  if (Math.abs(target - shown) < 0.0005) shown = target;
  bar.style.transform = `scaleX(${shown})`;
  requestAnimationFrame(frame);
}

window.addEventListener('resize', readScroll);
readScroll();
shown = target; // start attached to the scroll position, wherever a reload lands
requestAnimationFrame(frame);
