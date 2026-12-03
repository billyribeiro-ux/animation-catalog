/**
 * Directional arrows. Each row of the index owns an arrow that turns to point along the
 * pointer's line of travel: the moment the pointer crosses a row, that row's arrow takes
 * the movement vector as its target and chases it around the shortest arc, while the
 * arrow chip itself nudges a few pixels in the direction of travel and then eases back.
 * Resting arrows keep their last heading.
 */

// --- Tunables ---------------------------------------------------------------------------------
const RESTING_ANGLE = -45; // degrees; where arrows sit before the pointer arrives
const CHASE = 0.15; // 0-1 per frame; how fast the arrow turns
const NUDGE_PX = 7; // how far the chip slides in the direction of travel
const MIN_MOVE = 3; // px of pointer travel before a new heading is taken
const NUDGE_DECAY = 0.88; // per-frame ease of the nudge back to rest
// ---------------------------------------------------------------------------------------------

const index = document.querySelector('[data-index]');
const rows = [...index.querySelectorAll('.work')];

const states = new Map();
for (const row of rows) {
  const svg = row.querySelector('svg');
  const chip = row.querySelector('.chip');
  states.set(row, {
    svg,
    chip,
    angle: RESTING_ANGLE,
    target: RESTING_ANGLE,
    dirX: 1,
    dirY: 0,
    nudge: 0,
  });
}

let lastX = null;
let lastY = null;

function onMove(event) {
  const row = event.target.closest('.work');
  if (row && lastX !== null && states.has(row)) {
    const dx = event.clientX - lastX;
    const dy = event.clientY - lastY;
    const dist = Math.hypot(dx, dy);
    if (dist >= MIN_MOVE) {
      const state = states.get(row);
      state.target = Math.atan2(dy, dx) * (180 / Math.PI);
      state.dirX = dx / dist;
      state.dirY = dy / dist;
      state.nudge = Math.min(1, dist / 22);
    }
  }
  lastX = event.clientX;
  lastY = event.clientY;
}

document.addEventListener('pointermove', onMove);

function frame() {
  for (const state of states.values()) {
    // Chase around the shortest arc, never the long way round.
    let delta = ((state.target - state.angle + 540) % 360) - 180;
    state.angle += delta * CHASE;
    state.nudge *= NUDGE_DECAY;
    state.svg.style.transform = `rotate(${state.angle.toFixed(2)}deg)`;
    state.chip.style.transform = `translate(${(state.dirX * state.nudge * NUDGE_PX).toFixed(2)}px, ${(state.dirY * state.nudge * NUDGE_PX).toFixed(2)}px)`;
  }
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
