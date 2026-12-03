/**
 * Laser grid intersection with diamond spark flare.
 *
 * Smoothly lerps orthogonal horizontal and vertical laser hairlines to the pointer
 * and flares a diamond star spark at their intersection proportional to pointer velocity.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FOLLOW_LERP = 0.22; // smoothing for laser guides tracking the pointer
const SPARK_SCALE_BOOST = 0.022; // velocity multiplier for spark flare scale
const PULSE_SPEED = 4.2; // ambient pulse frequency of the spark
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const lx = document.querySelector('[data-lx]');
const ly = document.querySelector('[data-ly]');
const spark = document.querySelector('[data-spark]');
const pill = document.querySelector('[data-pill]');
const coordsEl = document.querySelector('[data-coords]');
const lockEl = document.querySelector('[data-lock]');

const state = {
  x: window.innerWidth * 0.72,
  y: window.innerHeight * 0.36,
  tx: window.innerWidth * 0.72,
  ty: window.innerHeight * 0.36,
};

stage.addEventListener('pointermove', (event) => {
  const rect = stage.getBoundingClientRect();
  state.tx = event.clientX - rect.left;
  state.ty = event.clientY - rect.top;
  lockEl.textContent = 'TRACKING';
});

function frame(now) {
  const t = now / 1000;
  const dx = state.tx - state.x;
  const dy = state.ty - state.y;
  state.x += dx * FOLLOW_LERP;
  state.y += dy * FOLLOW_LERP;

  const speed = Math.hypot(dx, dy);
  const pulse = 1 + 0.1 * Math.sin(t * PULSE_SPEED);
  const scale = Math.min(1.85, pulse + speed * SPARK_SCALE_BOOST);

  lx.style.transform = `translate3d(0, ${state.y.toFixed(1)}px, 0)`;
  ly.style.transform = `translate3d(${state.x.toFixed(1)}px, 0, 0)`;
  spark.style.transform = `translate3d(${state.x.toFixed(1)}px, ${state.y.toFixed(1)}px, 0) scale(${scale.toFixed(3)})`;
  pill.style.transform = `translate3d(${(state.x + 18).toFixed(1)}px, ${(state.y + 18).toFixed(1)}px, 0)`;

  const sx = String(Math.round(state.x)).padStart(4, '0');
  const sy = String(Math.round(state.y)).padStart(4, '0');
  pill.textContent = `X ${sx} · Y ${sy}`;
  coordsEl.textContent = `${sx} , ${sy}`;

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
