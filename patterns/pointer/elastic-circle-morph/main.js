/**
 * Elastic circle morph: a soft cursor orb follows the pointer with smooth damping,
 * elongates into an oriented ellipse along its smoothed velocity vector while keeping
 * area roughly balanced, and relaxes back to a round circle at rest.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FOLLOW_RATE = 7.8; // exponential tracking speed for the main orb (1/s)
const RING_RATE = 4.6; // slower lag for the outer trailing halo ring (1/s)
const RELAX_RATE = 1.65; // velocity decay speed back to round circle (1/s)
const STRETCH_GAIN = 0.0028; // how much velocity stretches the major axis
const MAX_STRETCH = 0.92; // maximum extra scaleX added along travel direction
const SQUASH_FACTOR = 0.62; // perpendicular compression ratio to preserve visual area
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const orb = document.querySelector('[data-orb]');
const ring = document.querySelector('[data-ring]');
const halo = document.querySelector('[data-halo]');
const ratioEl = document.querySelector('[data-ratio]');
const angleEl = document.querySelector('[data-angle]');
const speedEl = document.querySelector('[data-speed]');

const state = {
  tx: window.innerWidth * 0.74,
  ty: window.innerHeight * 0.44,
  x: window.innerWidth * 0.74,
  y: window.innerHeight * 0.44,
  rx: window.innerWidth * 0.74,
  ry: window.innerHeight * 0.44,
  vx: 0,
  vy: 0,
  angle: 0,
  moved: false,
  lastPx: null,
  lastPy: null,
};

function onPointerMove(event) {
  const rect = stage.getBoundingClientRect();
  const px = event.clientX - rect.left;
  const py = event.clientY - rect.top;
  if (state.lastPx !== null) {
    const dx = px - state.lastPx;
    const dy = py - state.lastPy;
    // Inject directional momentum on every move step so velocity peaks cleanly
    state.vx = state.vx * 0.65 + dx * 18;
    state.vy = state.vy * 0.65 + dy * 18;
  } else {
    // First arrival: orient stretch along the vector from resting orb toward pointer
    const dx = px - state.x;
    const dy = py - state.y;
    const dist = Math.hypot(dx, dy) || 1;
    const kick = Math.min(460, dist * 1.15);
    state.vx = (dx / dist) * kick;
    state.vy = (dy / dist) * kick;
  }
  state.lastPx = px;
  state.lastPy = py;
  state.tx = px;
  state.ty = py;
  state.moved = true;
}

window.addEventListener('pointermove', onPointerMove, { passive: true });
window.addEventListener('resize', () => {
  if (!state.moved) {
    state.tx = state.x = state.rx = window.innerWidth * 0.74;
    state.ty = state.y = state.ry = window.innerHeight * 0.44;
  }
});

let lastTime = performance.now();

function render(now) {
  const dt = Math.min(0.2, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;

  // Follow target with frame-rate-independent exponential smoothing
  const orbLerp = 1 - Math.exp(-FOLLOW_RATE * dt);
  const ringLerp = 1 - Math.exp(-RING_RATE * dt);
  const prevX = state.x;
  const prevY = state.y;
  state.x += (state.tx - state.x) * orbLerp;
  state.y += (state.ty - state.y) * orbLerp;
  state.rx += (state.x - state.rx) * ringLerp;
  state.ry += (state.y - state.ry) * ringLerp;

  // Blend instantaneous follower motion into velocity memory, then decay smoothly
  const followVx = (state.x - prevX) / dt;
  const followVy = (state.y - prevY) / dt;
  const decay = Math.exp(-RELAX_RATE * dt);
  state.vx = state.vx * decay + followVx * (1 - decay) * 0.65;
  state.vy = state.vy * decay + followVy * (1 - decay) * 0.65;

  const speed = Math.hypot(state.vx, state.vy);
  if (speed > 2) {
    state.angle = Math.atan2(state.vy, state.vx);
  }

  const stretch = Math.min(MAX_STRETCH, speed * STRETCH_GAIN);
  const sx = 1 + stretch;
  const sy = 1 / (1 + stretch * SQUASH_FACTOR);
  const deg = (state.angle * 180) / Math.PI;

  const ringStretch = stretch * 0.72;
  const rsx = 1 + ringStretch;
  const rsy = 1 / (1 + ringStretch * SQUASH_FACTOR);

  orb.style.transform = `translate3d(${state.x.toFixed(2)}px, ${state.y.toFixed(2)}px, 0) rotate(${deg.toFixed(2)}deg) scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`;
  ring.style.transform = `translate3d(${state.rx.toFixed(2)}px, ${state.ry.toFixed(2)}px, 0) rotate(${deg.toFixed(2)}deg) scale(${rsx.toFixed(3)}, ${rsy.toFixed(3)})`;
  halo.style.transform = `translate3d(${state.rx.toFixed(2)}px, ${state.ry.toFixed(2)}px, 0) rotate(${deg.toFixed(2)}deg) scale(${(1 + stretch * 0.55).toFixed(3)}, ${(1 / (1 + stretch * 0.35)).toFixed(3)})`;

  const ratio = sx / sy;
  const heading = ((Math.round(deg) % 360) + 360) % 360;
  ratioEl.textContent = `${ratio.toFixed(2)} : 1`;
  angleEl.textContent = `${String(heading).padStart(3, '0')}°`;
  speedEl.textContent = `${String(Math.round(speed)).padStart(3, '0')} px/s`;

  requestAnimationFrame(render);
}

render(lastTime);
