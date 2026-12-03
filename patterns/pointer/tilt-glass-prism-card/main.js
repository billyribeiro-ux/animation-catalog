/**
 * Tilt glass prism card: a frosted glass pass tilts smoothly in 3D toward the pointer
 * while a masked conic-and-radial iridescent bevel reflection sweeps around its edges.
 */

// --- Tunables ---------------------------------------------------------------------------------
const MAX_TILT = 19; // maximum pitch/yaw rotation in degrees
const FOLLOW_RATE = 9.5; // smoothing speed toward target tilt and reflection (1/s)
const EDGE_SPIN = 115; // degrees the spectral border rotates across card travel
const BASE_ANGLE = 130; // resting iridescent conic angle in degrees
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const card = document.querySelector('[data-card]');
const rxEl = document.querySelector('[data-rx]');
const ryEl = document.querySelector('[data-ry]');
const angleEl = document.querySelector('[data-angle]');

const state = {
  targetRx: 0,
  targetRy: 0,
  targetPx: 50,
  targetPy: 50,
  targetAngle: BASE_ANGLE,
  targetSheen: 0.24,
  rx: 0,
  ry: 0,
  px: 50,
  py: 50,
  angle: BASE_ANGLE,
  sheen: 0.24,
};

function updateFromPointer(event) {
  const rect = card.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  // Normalize pointer offset relative to card dimensions, clamped gently for full-stage tracking
  const nx = Math.max(-1.15, Math.min(1.15, (event.clientX - cx) / (rect.width * 0.55)));
  const ny = Math.max(-1.15, Math.min(1.15, (event.clientY - cy) / (rect.height * 0.6)));

  state.targetRy = nx * MAX_TILT;
  state.targetRx = -ny * MAX_TILT;
  state.targetPx = Math.max(0, Math.min(100, ((event.clientX - rect.left) / rect.width) * 100));
  state.targetPy = Math.max(0, Math.min(100, ((event.clientY - rect.top) / rect.height) * 100));
  state.targetAngle = BASE_ANGLE + Math.atan2(ny, nx) * (180 / Math.PI) * 0.75 + nx * EDGE_SPIN * 0.35;
  state.targetSheen = 0.85;
}

stage.addEventListener('pointermove', updateFromPointer, { passive: true });
stage.addEventListener('pointerleave', () => {
  state.targetRx = 0;
  state.targetRy = 0;
  state.targetPx = 50;
  state.targetPy = 50;
  state.targetAngle = BASE_ANGLE;
  state.targetSheen = 0.24;
});

const signed = (v) => `${v >= 0 ? '+' : ''}${v.toFixed(1)}°`;
let lastTime = performance.now();

function frame(now) {
  const dt = Math.min(0.2, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;

  const t = 1 - Math.exp(-FOLLOW_RATE * dt);
  state.rx += (state.targetRx - state.rx) * t;
  state.ry += (state.targetRy - state.ry) * t;
  state.px += (state.targetPx - state.px) * t;
  state.py += (state.targetPy - state.py) * t;
  state.angle += (state.targetAngle - state.angle) * t;
  state.sheen += (state.targetSheen - state.sheen) * t;

  card.style.transform = `rotateX(${state.rx.toFixed(2)}deg) rotateY(${state.ry.toFixed(2)}deg)`;
  card.style.setProperty('--px', `${state.px.toFixed(1)}%`);
  card.style.setProperty('--py', `${state.py.toFixed(1)}%`);
  card.style.setProperty('--angle', `${state.angle.toFixed(1)}deg`);
  card.style.setProperty('--sheen', state.sheen.toFixed(3));

  rxEl.textContent = signed(state.rx);
  ryEl.textContent = signed(state.ry);
  angleEl.textContent = `${(((Math.round(state.angle) % 360) + 360) % 360)}°`;

  requestAnimationFrame(frame);
}

frame(lastTime);
