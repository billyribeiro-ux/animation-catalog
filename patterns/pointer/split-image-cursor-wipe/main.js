/**
 * Split image cursor wipe: horizontal pointer position scrubs a crisp vertical divider via
 * CSS clip-path to compare two cinema color grades in real time, while the divider pill glides
 * smoothly along the vertical axis.
 */

// --- Tunables ---------------------------------------------------------------------------------
const INITIAL_SPLIT = 0.72; // resting split fraction before hover (0–1)
const INITIAL_Y = 0.5; // resting handle vertical fraction
const FOLLOW_X = 14; // horizontal wipe damping speed
const FOLLOW_Y = 9; // vertical handle pill damping speed
const MARGIN_CLAMP = 0.04; // keep divider slightly inside the viewport edges
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const pctEl = document.querySelector('[data-pct]');
const readoutEl = document.querySelector('[data-readout]');
const barFill = document.querySelector('[data-bar]');

const state = {
  split: INITIAL_SPLIT,
  targetSplit: INITIAL_SPLIT,
  y: INITIAL_Y,
  targetY: INITIAL_Y,
};

function handlePointer(event) {
  const rect = stage.getBoundingClientRect();
  const nx = (event.clientX - rect.left) / Math.max(1, rect.width);
  const ny = (event.clientY - rect.top) / Math.max(1, rect.height);
  state.targetSplit = Math.max(MARGIN_CLAMP, Math.min(1 - MARGIN_CLAMP, nx));
  state.targetY = Math.max(0.14, Math.min(0.86, ny));
}

stage.addEventListener('pointerenter', handlePointer);
stage.addEventListener('pointermove', handlePointer);
stage.addEventListener('pointerleave', () => {
  state.targetSplit = INITIAL_SPLIT;
  state.targetY = INITIAL_Y;
});

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;

  state.split += (state.targetSplit - state.split) * (1 - Math.exp(-FOLLOW_X * dt));
  state.y += (state.targetY - state.y) * (1 - Math.exp(-FOLLOW_Y * dt));

  const pct = state.split * 100;
  stage.style.setProperty('--split', `${pct.toFixed(2)}%`);
  stage.style.setProperty('--handle-y', `${(state.y * 100).toFixed(2)}%`);
  pctEl.textContent = `${Math.round(pct)}%`;
  readoutEl.textContent = `${pct.toFixed(1)}%`;
  barFill.style.transform = `scaleX(${state.split.toFixed(4)})`;

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
