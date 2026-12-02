/**
 * Chromatic echo stack: three CMYK offset plates trail a solid key-plate headline,
 * fanning outward along distinct vectors with phase lag and re-converging in a breathing loop.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BREATH_PERIOD = 3.2; // seconds per full fan-out and convergence cycle
const SPREAD_X = 42; // maximum horizontal echo displacement in pixels
const SPREAD_Y = 26; // maximum vertical echo displacement in pixels
const MAX_ROTATE_DEG = 2.6; // subtle angular fan at maximum separation
const PHASE_LAG = 0.28; // radians of lag between successive CMY plates
// ---------------------------------------------------------------------------------------------

const plateC = document.querySelector('[data-plate="c"]');
const plateM = document.querySelector('[data-plate="m"]');
const plateY = document.querySelector('[data-plate="y"]');
const plateK = document.querySelector('[data-plate="k"]');
const readoutEl = document.querySelector('[data-readout]');

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const startTime = performance.now();

function breathEnvelope(theta) {
  // Smooth symmetric wave that pauses briefly at crisp registration before fanning out
  const s = 0.5 - 0.5 * Math.cos(theta);
  return Math.pow(s, 1.35);
}

function render(nowMs) {
  // Offset initial phase slightly so frame 0 opens with crisp visible separation
  const t = reduced ? 0.9 : (nowMs - startTime) / 1000 + 0.55;
  const omega = (Math.PI * 2) / BREATH_PERIOD;
  const baseTheta = t * omega;

  const envC = breathEnvelope(baseTheta);
  const envM = breathEnvelope(baseTheta - PHASE_LAG);
  const envY = breathEnvelope(baseTheta - PHASE_LAG * 2);
  const dir = Math.sin(baseTheta * 0.5) >= 0 ? 1 : -1;

  const cx = -SPREAD_X * envC * 0.85;
  const cy = -SPREAD_Y * envC * 0.72;
  const mx = SPREAD_X * envM * 0.95 * dir;
  const my = SPREAD_Y * envM * 0.55;
  const yx = SPREAD_X * envY * 0.45 * -dir;
  const yy = SPREAD_Y * envY * 1.1;

  plateC.style.transform = `translate3d(${cx.toFixed(1)}px, ${cy.toFixed(1)}px, 0) rotate(${(-MAX_ROTATE_DEG * envC).toFixed(2)}deg)`;
  plateM.style.transform = `translate3d(${mx.toFixed(1)}px, ${my.toFixed(1)}px, 0) rotate(${(MAX_ROTATE_DEG * envM * 0.8).toFixed(2)}deg)`;
  plateY.style.transform = `translate3d(${yx.toFixed(1)}px, ${yy.toFixed(1)}px, 0) rotate(${(MAX_ROTATE_DEG * envY * 1.15).toFixed(2)}deg)`;
  plateK.style.transform = `scale(${(1 + 0.018 * envC).toFixed(4)})`;

  const fmt = (v) => `${v >= 0 ? '+' : ''}${Math.round(v)}`;
  readoutEl.textContent = `C ${fmt(cx)} / M ${fmt(mx)} / Y ${fmt(yy)} px`;

  if (!reduced) requestAnimationFrame(render);
}

render(performance.now());
