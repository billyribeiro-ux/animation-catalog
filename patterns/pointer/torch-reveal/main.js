/**
 * Torch reveal: a smooth radial mask and warm volumetric tungsten glow follow the pointer across
 * a darkened vault, uncovering hidden photography, typography and marginal annotations inside
 * the beam while the rest of the chamber stays in shadow.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BEAM_RADIUS = 310; // illuminated torch radius in px while hovering
const IDLE_RADIUS = 175; // smaller resting torch radius on initial load
const FOLLOW_LERP = 0.16; // smoothing factor per frame for beam travel
const RADIUS_LERP = 0.12; // smoothing factor per frame for beam expansion
const REST_POS = [0.82, 0.2]; // initial normalized [x, y] beam corner on load
// ---------------------------------------------------------------------------------------------

const vault = document.querySelector('[data-vault]');
const ring = document.querySelector('[data-ring]');
const coordsEl = document.querySelector('[data-coords]');
const litCoordsEl = document.querySelector('[data-lit-coords]');

const state = {
  targetX: window.innerWidth * REST_POS[0],
  targetY: window.innerHeight * REST_POS[1],
  x: window.innerWidth * REST_POS[0],
  y: window.innerHeight * REST_POS[1],
  targetR: IDLE_RADIUS,
  r: IDLE_RADIUS,
};

function applyBeam() {
  vault.style.setProperty('--x', `${state.x.toFixed(1)}px`);
  vault.style.setProperty('--y', `${state.y.toFixed(1)}px`);
  vault.style.setProperty('--r', `${state.r.toFixed(1)}px`);
  ring.style.transform = `translate3d(${state.x.toFixed(1)}px, ${state.y.toFixed(1)}px, 0) translate(-50%, -50%)`;

  const px = Math.round((state.x / Math.max(1, window.innerWidth)) * 100);
  const py = Math.round((state.y / Math.max(1, window.innerHeight)) * 100);
  const text = `X ${String(px).padStart(2, '0')}% · Y ${String(py).padStart(2, '0')}%`;
  coordsEl.textContent = text;
  litCoordsEl.textContent = text;
}

window.addEventListener('pointermove', (event) => {
  state.targetX = event.clientX;
  state.targetY = event.clientY;
  state.targetR = BEAM_RADIUS;
});

vault.addEventListener('pointerleave', () => {
  state.targetR = IDLE_RADIUS;
});

window.addEventListener('resize', () => {
  state.targetX = Math.min(window.innerWidth, state.targetX);
  state.targetY = Math.min(window.innerHeight, state.targetY);
});

applyBeam();

let lastMs = performance.now();
function frame(nowMs) {
  const dt = Math.min(0.08, (nowMs - lastMs) / 1000);
  lastMs = nowMs;

  const posFactor = 1 - Math.pow(1 - FOLLOW_LERP, dt * 60);
  const radFactor = 1 - Math.pow(1 - RADIUS_LERP, dt * 60);
  state.x += (state.targetX - state.x) * posFactor;
  state.y += (state.targetY - state.y) * posFactor;
  state.r += (state.targetR - state.r) * radFactor;

  applyBeam();
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
