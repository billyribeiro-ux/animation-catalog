/**
 * Split-screen invert type: a centered editorial composition is rendered on paired dark and
 * light planes that share exact layout geometry. A moving vertical clip-path boundary sweeps
 * smoothly across the viewport (or follows the pointer on hover), inverting every glyph cleanly
 * right at the seam without stacking-context blend-mode quirks.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PERIOD_SECONDS = 4.6; // seconds for a full left-right-left sweep
const START_PHASE = 0.08; // starts off-center left so early frames span distinct splits
const MIN_SPLIT = 0.16; // leftmost boundary as a fraction of viewport width
const MAX_SPLIT = 0.84; // rightmost boundary as a fraction of viewport width
const POINTER_LERP = 0.14; // smoothing factor when following a hovering pointer
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const lightPlane = document.querySelector('[data-light]');
const seam = document.querySelector('[data-seam]');
const readout = document.querySelector('[data-readout]');

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const startTime = performance.now();

let hovering = false;
let targetSplit = 0.28;
let currentSplit = 0.28;

canvas.addEventListener('pointermove', (event) => {
  hovering = true;
  targetSplit = Math.max(0.06, Math.min(0.94, event.clientX / Math.max(1, window.innerWidth)));
});

canvas.addEventListener('pointerleave', () => {
  hovering = false;
});

function render(now) {
  const elapsed = (now - startTime) / 1000;
  const angle = (START_PHASE + elapsed / PERIOD_SECONDS) * Math.PI * 2;
  const autoSplit = reduced
    ? 0.5
    : MIN_SPLIT + (MAX_SPLIT - MIN_SPLIT) * (0.5 - 0.5 * Math.cos(angle));

  currentSplit = hovering
    ? currentSplit + (targetSplit - currentSplit) * POINTER_LERP
    : autoSplit;

  const pct = currentSplit * 100;
  lightPlane.style.clipPath = `inset(0 ${(100 - pct).toFixed(2)}% 0 0)`;
  seam.style.left = `${pct.toFixed(2)}%`;
  readout.textContent = `${String(Math.round(pct)).padStart(2, '0')}%`;
}

function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}

render(performance.now());
requestAnimationFrame(frame);
