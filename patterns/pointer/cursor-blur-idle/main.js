/**
 * Cursor blur idle: an optical reticle cursor glides after the pointer like a lens carriage,
 * staying razor-sharp while it travels; once it settles, the ring blooms into a soft,
 * defocused bokeh halo.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FOLLOW_LERP = 0.028; // smoothing factor per frame for the lens-carriage glide
const MAX_BLUR = 26; // Gaussian blur radius in px when fully settled
const HALO_SCALE = 1.85; // scale multiplier of the bokeh halo when idle
const MOVE_SPEED = 140; // px/s of reticle travel at/above which focus is fully sharp
const SETTLE_SPEED = 26; // px/s below which the reticle counts as settled and blooms
const BLUR_IN_RATE = 3.2; // speed at which the bokeh bloom builds once settled
const SHARP_RATE = 10.0; // speed at which focus snaps back while travelling
const HALO_REST_OPACITY = 0.22; // faint warm glow kept around the sharp reticle
const SPEED_SMOOTH = 10.0; // exponential smoothing of the measured travel speed
// ---------------------------------------------------------------------------------------------

const reticle = document.querySelector('[data-reticle]');
const streak = document.querySelector('[data-streak]');
const halo = document.querySelector('[data-halo]');
const sharp = document.querySelector('[data-sharp]');
const stateEl = document.querySelector('[data-state]');
const blurEl = document.querySelector('[data-blur]');
const barEl = document.querySelector('[data-bar]');

const state = {
  targetX: window.innerWidth * 0.64,
  targetY: window.innerHeight * 0.34,
  x: window.innerWidth * 0.64,
  y: window.innerHeight * 0.34,
  speed: 0,
  angle: 0,
  blur: MAX_BLUR,
};

window.addEventListener('pointermove', (event) => {
  state.targetX = event.clientX;
  state.targetY = event.clientY;
});

let lastSec = performance.now() / 1000;

function render(nowMs) {
  const nowSec = nowMs / 1000;
  const dt = Math.min(0.1, Math.max(0.001, nowSec - lastSec));
  lastSec = nowSec;

  const follow = 1 - Math.pow(1 - FOLLOW_LERP, dt * 60);
  const prevX = state.x;
  const prevY = state.y;
  state.x += (state.targetX - state.x) * follow;
  state.y += (state.targetY - state.y) * follow;

  // measured travel speed of the on-screen reticle drives the focus state
  const inst = Math.hypot(state.x - prevX, state.y - prevY) / dt;
  state.speed += (inst - state.speed) * (1 - Math.exp(-SPEED_SMOOTH * dt));
  if (state.speed > 24 && inst > 4) {
    state.angle = Math.atan2(state.y - prevY, state.x - prevX);
  }

  let targetBlur;
  if (state.speed >= MOVE_SPEED) {
    targetBlur = 0;
  } else if (state.speed <= SETTLE_SPEED) {
    targetBlur = MAX_BLUR;
  } else {
    const mix = (state.speed - SETTLE_SPEED) / (MOVE_SPEED - SETTLE_SPEED);
    targetBlur = MAX_BLUR * (1 - mix);
  }
  const rate = targetBlur < state.blur ? SHARP_RATE : BLUR_IN_RATE;
  state.blur += (targetBlur - state.blur) * (1 - Math.exp(-rate * dt));

  const t = state.blur / MAX_BLUR;

  reticle.style.transform = `translate3d(${state.x.toFixed(1)}px, ${state.y.toFixed(1)}px, 0)`;

  // velocity trail: stretches along the travel direction while the carriage moves
  const stretch = Math.min(1, state.speed / 320);
  streak.style.opacity = (stretch * 0.9).toFixed(3);
  streak.style.transform =
    `translate(-50%, -50%) rotate(${state.angle.toFixed(2)}rad) ` +
    `scaleX(${(0.3 + 0.7 * stretch).toFixed(3)})`;

  // the bokeh halo swells and softens as focus falls away
  halo.style.filter = `blur(${state.blur.toFixed(1)}px)`;
  halo.style.transform = `scale(${(1 + (HALO_SCALE - 1) * t).toFixed(3)})`;
  halo.style.opacity = (HALO_REST_OPACITY + (1 - HALO_REST_OPACITY) * t).toFixed(3);

  // the precision crosshair fades out as the lens defocuses
  sharp.style.opacity = (1 - t).toFixed(3);
  sharp.style.transform = `scale(${(1 - 0.14 * t).toFixed(3)})`;

  stateEl.textContent = t < 0.22 ? 'SHARP' : t < 0.72 ? 'SOFTENING' : 'IDLE';
  blurEl.textContent = `${state.blur.toFixed(1)} px`;
  barEl.style.transform = `scaleX(${Math.max(0.04, t).toFixed(3)})`;

  requestAnimationFrame(render);
}

requestAnimationFrame(render);
