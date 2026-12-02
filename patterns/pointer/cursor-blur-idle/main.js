/**
 * Cursor blur idle: an optical reticle cursor snaps into crisp focus when the pointer moves and
 * gradually blooms into a soft, defocused Gaussian halo once the pointer goes idle.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FOLLOW_LERP = 0.2; // smoothing factor per frame for cursor travel
const MAX_BLUR = 18; // Gaussian blur radius in px when fully idle
const IDLE_SCALE = 1.52; // scale multiplier of the cursor aura when idle
const IDLE_DELAY = 0.32; // seconds of stillness before defocusing begins
const BLUR_IN_RATE = 4.2; // speed at which blur builds once idle
const SHARP_RATE = 18.0; // speed at which blur clears during movement
// ---------------------------------------------------------------------------------------------

const reticle = document.querySelector('[data-reticle]');
const body = document.querySelector('[data-reticle-body]');
const stateEl = document.querySelector('[data-state]');
const blurEl = document.querySelector('[data-blur]');
const barEl = document.querySelector('[data-bar]');

const state = {
  targetX: window.innerWidth * 0.64,
  targetY: window.innerHeight * 0.34,
  x: window.innerWidth * 0.64,
  y: window.innerHeight * 0.34,
  blur: MAX_BLUR,
  lastMoveSec: -10,
};

window.addEventListener('pointermove', (event) => {
  const dx = event.clientX - state.targetX;
  const dy = event.clientY - state.targetY;
  state.targetX = event.clientX;
  state.targetY = event.clientY;
  if (Math.hypot(dx, dy) > 1.5) {
    state.lastMoveSec = performance.now() / 1000;
  }
});

let lastSec = performance.now() / 1000;

function render(nowMs) {
  const nowSec = nowMs / 1000;
  const dt = Math.min(0.1, Math.max(0.001, nowSec - lastSec));
  lastSec = nowSec;

  const follow = 1 - Math.pow(1 - FOLLOW_LERP, dt * 60);
  state.x += (state.targetX - state.x) * follow;
  state.y += (state.targetY - state.y) * follow;

  const idleFor = nowSec - state.lastMoveSec;
  const targetBlur = idleFor > IDLE_DELAY ? MAX_BLUR : 0;
  const rate = targetBlur > state.blur ? BLUR_IN_RATE : SHARP_RATE;
  state.blur += (targetBlur - state.blur) * (1 - Math.exp(-rate * dt));

  const t = state.blur / MAX_BLUR;
  const scale = 1 + (IDLE_SCALE - 1) * t;
  const opacity = 1 - 0.22 * t;

  reticle.style.transform = `translate3d(${state.x.toFixed(1)}px, ${state.y.toFixed(1)}px, 0)`;
  body.style.transform = `translate(-50%, -50%) scale(${scale.toFixed(3)})`;
  body.style.filter = `blur(${state.blur.toFixed(1)}px)`;
  body.style.opacity = opacity.toFixed(3);

  stateEl.textContent = t < 0.22 ? 'SHARP' : t < 0.72 ? 'SOFTENING' : 'IDLE';
  blurEl.textContent = `${state.blur.toFixed(1)} px`;
  barEl.style.transform = `scaleX(${Math.max(0.04, t).toFixed(3)})`;

  requestAnimationFrame(render);
}

requestAnimationFrame(render);
