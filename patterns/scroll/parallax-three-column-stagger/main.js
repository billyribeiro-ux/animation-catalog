/**
 * Three-column stagger. Three masonry walls sit in a fixed-height section with
 * headroom above and below; each wall drifts by its own fraction of the page's
 * progress, so the left wall (0.70x) lags behind the scroll, the centre rides it
 * (1.00x) and the right wall (1.35x) runs ahead.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SPEEDS = [
  ['.wall-col.a', 0.7],
  ['.wall-col.b', 1.0],
  ['.wall-col.c', 1.35],
];
const THROW_VH = 100; // drift, in viewport heights, spanned by a full unit of speed difference
// ---------------------------------------------------------------------------------------------

const cols = SPEEDS.map(([selector, speed]) => ({
  el: document.querySelector(selector),
  speed,
}));

function frame() {
  const vh = window.innerHeight;
  const max = document.documentElement.scrollHeight - vh;
  const p = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
  for (const { el, speed } of cols) {
    const y = ((1 - speed) * THROW_VH * vh * p) / 100;
    el.style.transform = `translate3d(0, ${y.toFixed(1)}px, 0)`;
  }
}

window.addEventListener('resize', frame);
function loop() {
  frame();
  requestAnimationFrame(loop);
}
loop();
