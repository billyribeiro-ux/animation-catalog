/**
 * Depth relief letters. The headline is filled with the depth map through
 * background-clip: text; an overlay blend of the bump layer gives the relief and a
 * screen-blended radial highlight acts as the light. The pointer drives the light and a
 * small counter-shift of the bump layer, and a slow Lissajous drift takes over when the
 * pointer rests, so the face is always being re-lit.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FOLLOW = 3.5; // how quickly the light chases the pointer (1/s)
const DRIFT_X = 0.5; // idle drift speed, horizontal, radians/s
const DRIFT_Y = 0.8; // idle drift speed, vertical
const PARALLAX = 0.35; // how far the bump layer counter-shifts, share of light travel
const IDLE_AFTER = 1200; // ms of pointer stillness before the drift takes over
// ---------------------------------------------------------------------------------------------

const el = document.querySelector('.relief');
let tx = 50;
let ty = 42;
let cx = 50;
let cy = 42;
let lastMove = -1e9;
let prevMs = null;

window.addEventListener('pointermove', (e) => {
  const r = el.getBoundingClientRect();
  tx = ((e.clientX - r.left) / r.width) * 100;
  ty = ((e.clientY - r.top) / r.height) * 100;
  lastMove = performance.now();
});

function frame(ms) {
  const t = ms / 1000;
  const dt = prevMs === null ? 0.016 : Math.min(0.1, (ms - prevMs) / 1000);
  prevMs = ms;
  if (ms - lastMove > IDLE_AFTER) {
    tx = 50 + Math.cos(t * DRIFT_X) * 32;
    ty = 44 + Math.sin(t * DRIFT_Y) * 24;
  }
  const k = 1 - Math.exp(-dt * FOLLOW);
  cx += (tx - cx) * k;
  cy += (ty - cy) * k;
  el.style.setProperty('--lx', `${cx.toFixed(2)}%`);
  el.style.setProperty('--ly', `${cy.toFixed(2)}%`);
  el.style.setProperty('--ox', `${((50 - cx) * PARALLAX).toFixed(2)}%`);
  el.style.setProperty('--oy', `${((50 - cy) * PARALLAX).toFixed(2)}%`);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
