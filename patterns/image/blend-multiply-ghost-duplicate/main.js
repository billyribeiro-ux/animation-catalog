/**
 * Multiply ghost duplicate. The plate is printed twice: the duplicate sits above the base in
 * mix-blend-mode multiply and drifts a few percent out of register on two slow sines with a
 * gentle scale swing, so the doubled darks travel through the image as a moving ghost.
 */

// --- Tunables ---------------------------------------------------------------------------------
const DRIFT_X = 0.05; // ghost wander, as a fraction of its own width
const DRIFT_Y = 0.032; // ghost wander, as a fraction of its own height
const SCALE_SWING = 0.04; // breathing of the ghost's scale around 1
const PERIOD = 8.5; // seconds for the main wander to repeat
// ---------------------------------------------------------------------------------------------

const ghost = document.querySelector('[data-ghost]');
const readout = document.querySelector('[data-readout]');
const TAU = Math.PI * 2;

function render(t) {
  const dx = Math.sin((t * TAU) / PERIOD) * DRIFT_X;
  const dy = Math.sin((t * TAU * 0.62) / PERIOD + 1.4) * DRIFT_Y;
  const scale = 1 + Math.sin((t * TAU * 0.45) / PERIOD + 2.2) * SCALE_SWING;
  ghost.style.transform = `translate(${(dx * 100).toFixed(2)}%, ${(dy * 100).toFixed(2)}%) scale(${scale.toFixed(3)})`;
  const fx = `${dx >= 0 ? '+' : ''}${(dx * 100).toFixed(1)}%`;
  const fy = `${dy >= 0 ? '+' : ''}${(dy * 100).toFixed(1)}%`;
  readout.textContent = `x ${fx} · y ${fy}`;
}

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

if (reduced) {
  render(0.8); // one held off-register frame, no loop
} else {
  const frame = (now) => {
    render(now / 1000);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
