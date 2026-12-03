/**
 * Chromatic text cursor: a bold centered display word separates its red and cyan
 * shadow layers smoothly in opposite directions proportional to pointer offset from
 * center plus damped arrival velocity.
 */

// --- Tunables ---------------------------------------------------------------------------------
const MAX_OFFSET_X = 34; // maximum horizontal channel separation in px
const MAX_OFFSET_Y = 22; // maximum vertical channel separation in px
const FOLLOW_RATE = 8.5; // smoothing speed toward pointer offset (1/s)
const IMPULSE_GAIN = 0.042; // temporary shear impulse injected by fast pointer sweeps
const IMPULSE_DECAY = 1.65; // decay speed of velocity shear impulse (1/s)
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const redEl = document.querySelector('[data-red]');
const cyanEl = document.querySelector('[data-cyan]');
const redOut = document.querySelector('[data-red-out]');
const cyanOut = document.querySelector('[data-cyan-out]');

const state = {
  targetX: 0,
  targetY: 0,
  ox: 0,
  oy: 0,
  impX: 0,
  impY: 0,
  lastPx: null,
  lastPy: null,
};

function onPointerMove(event) {
  const rect = stage.getBoundingClientRect();
  const px = event.clientX - rect.left;
  const py = event.clientY - rect.top;
  const nx = ((px / rect.width) - 0.5) * 2;
  const ny = ((py / rect.height) - 0.5) * 2;

  state.targetX = nx * MAX_OFFSET_X;
  state.targetY = ny * MAX_OFFSET_Y;

  if (state.lastPx !== null) {
    const dx = px - state.lastPx;
    const dy = py - state.lastPy;
    state.impX = Math.max(-MAX_OFFSET_X, Math.min(MAX_OFFSET_X, state.impX + dx * IMPULSE_GAIN * 2.2));
    state.impY = Math.max(-MAX_OFFSET_Y, Math.min(MAX_OFFSET_Y, state.impY + dy * IMPULSE_GAIN * 2.2));
  } else {
    state.impX = 24;
    state.impY = 12;
  }
  state.lastPx = px;
  state.lastPy = py;
}

stage.addEventListener('pointermove', onPointerMove, { passive: true });
stage.addEventListener('pointerleave', () => {
  state.targetX = 0;
  state.targetY = 0;
  state.lastPx = null;
  state.lastPy = null;
});

const fmt = (v) => `${v >= 0 ? '+' : ''}${v.toFixed(1)}`;
let lastTime = performance.now();

function frame(now) {
  const dt = Math.min(0.2, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;

  const follow = 1 - Math.exp(-FOLLOW_RATE * dt);
  const decay = Math.exp(-IMPULSE_DECAY * dt);
  state.impX *= decay;
  state.impY *= decay;

  const goalX = Math.max(-MAX_OFFSET_X, Math.min(MAX_OFFSET_X, state.targetX + state.impX));
  const goalY = Math.max(-MAX_OFFSET_Y, Math.min(MAX_OFFSET_Y, state.targetY + state.impY));

  state.ox += (goalX - state.ox) * follow;
  state.oy += (goalY - state.oy) * follow;

  redEl.style.transform = `translate3d(${state.ox.toFixed(2)}px, ${state.oy.toFixed(2)}px, 0)`;
  cyanEl.style.transform = `translate3d(${(-state.ox).toFixed(2)}px, ${(-state.oy).toFixed(2)}px, 0)`;

  redOut.textContent = `${fmt(state.ox)} , ${fmt(state.oy)}`;
  cyanOut.textContent = `${fmt(-state.ox)} , ${fmt(-state.oy)}`;

  requestAnimationFrame(frame);
}

frame(lastTime);
