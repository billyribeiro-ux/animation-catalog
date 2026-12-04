/**
 * Resizable split pane. A divider between a contents rail and the article is dragged to
 * resize the panes, but the layout never tracks the pointer directly: the split is a
 * physical spring (stiffness and damping), so the panes chase the drag and settle with a
 * soft bounce. Double-clicking the divider springs the layout back to its default split.
 */

// --- Tunables ---------------------------------------------------------------------------------
const STIFFNESS = 170; // spring stiffness; higher snaps to the pointer faster
const DAMPING = 16; // spring damping; lower bounces longer at the settle
const DEFAULT_SPLIT = 460; // resting width of the left pane, px
const MIN = 210; // narrowest the left pane may go
const MAX = 720; // widest the left pane may go
// ---------------------------------------------------------------------------------------------

const panes = document.querySelector('[data-panes]');
const side = document.querySelector('[data-side]');
const divider = document.querySelector('[data-divider]');
const pct = document.querySelector('[data-pct]');

let current = DEFAULT_SPLIT;
let target = DEFAULT_SPLIT;
let velocity = 0;
let dragging = false;
let last = performance.now();

divider.addEventListener('pointerdown', (event) => {
  dragging = true;
  divider.setPointerCapture(event.pointerId);
  divider.classList.add('is-active');
  event.preventDefault();
});

divider.addEventListener('pointermove', (event) => {
  if (!dragging) return;
  const left = panes.getBoundingClientRect().left;
  target = Math.min(MAX, Math.max(MIN, event.clientX - left));
});

const release = () => {
  if (!dragging) return;
  dragging = false;
  divider.classList.remove('is-active');
};
divider.addEventListener('pointerup', release);
divider.addEventListener('pointercancel', release);

divider.addEventListener('dblclick', () => {
  target = DEFAULT_SPLIT;
});

function frame(now) {
  const dt = Math.min(0.032, (now - last) / 1000);
  last = now;
  velocity += (target - current) * STIFFNESS * dt;
  velocity *= Math.exp(-DAMPING * dt);
  current += velocity * dt;
  side.style.width = `${current.toFixed(1)}px`;
  divider.style.left = `${current.toFixed(1)}px`;
  pct.textContent = `${Math.round((current / panes.clientWidth) * 100)}%`;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.addEventListener('resize', () => {
  target = Math.min(MAX, Math.max(MIN, target));
});
