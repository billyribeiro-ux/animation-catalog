/**
 * Velocity stretch and skew. The bar chases the pointer with an exponential lag; its own
 * per-frame displacement is the velocity signal. That signal is smoothed, and drives the
 * bar's transform: rotate toward the smoothed heading, scale along the travel axis (the
 * cross axis shrinks to keep the area roughly constant), and skew with the horizontal
 * component. At rest the stretch relaxes to 1 and the heading freezes.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CHASE = 5.5; // 1/s exponential chase of the pointer
const SPEED_REF = 700; // px/s that reaches full stretch
const MAX_STRETCH = 2.1; // stretch at full speed
const SMOOTH = 3.2; // 1/s rise and decay of the smoothed velocity
const SKEW_PER_PX = 0.02; // degrees of skew per px/s of horizontal velocity
const SKEW_MAX = 9; // deg
const WOBBLE = 5; // px radius of the idle orbit, so the bar never fully dies
const BAR_W = 56; // px
const BAR_H = 16; // px
// ---------------------------------------------------------------------------------------------

const bar = document.querySelector('.cursor-bar');
const speedEl = document.querySelector('[data-speed]');
const headingEl = document.querySelector('[data-heading]');
const stretchEl = document.querySelector('[data-stretch]');

let pointerX = window.innerWidth / 2;
let pointerY = window.innerHeight / 2;
let x = pointerX;
let y = pointerY;
let svx = 0;
let svy = 0;
let angle = 0;
let last = performance.now();

window.addEventListener('pointermove', (event) => {
  pointerX = event.clientX;
  pointerY = event.clientY;
});

function frame(now) {
  const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
  last = now;
  const t = now / 1000;

  // Idle orbit around the pointer keeps a whisper of motion when the pointer rests.
  const goalX = pointerX + Math.sin(t * 1.6) * WOBBLE;
  const goalY = pointerY + Math.cos(t * 1.25) * WOBBLE;

  const chase = 1 - Math.exp(-CHASE * dt);
  const oldX = x;
  const oldY = y;
  x += (goalX - x) * chase;
  y += (goalY - y) * chase;

  const smooth = 1 - Math.exp(-SMOOTH * dt);
  svx += ((x - oldX) / dt - svx) * smooth;
  svy += ((y - oldY) / dt - svy) * smooth;

  const speed = Math.hypot(svx, svy);
  const stretch = 1 + Math.min(1, speed / SPEED_REF) * (MAX_STRETCH - 1);
  if (speed > 6) angle = Math.atan2(svy, svx);
  const skew = Math.max(-SKEW_MAX, Math.min(SKEW_MAX, svx * SKEW_PER_PX));

  bar.style.transform = `translate3d(${(x - BAR_W / 2).toFixed(1)}px, ${(y - BAR_H / 2).toFixed(
    1,
  )}px, 0) rotate(${angle.toFixed(3)}rad) scale(${stretch.toFixed(3)}, ${(1 / stretch).toFixed(
    3,
  )}) skewX(${skew.toFixed(2)}deg)`;

  speedEl.textContent = String(Math.min(999, Math.round(speed))).padStart(3, '0');
  headingEl.textContent = String(Math.round(((angle * 180) / Math.PI + 360) % 360)).padStart(3, '0');
  stretchEl.textContent = stretch.toFixed(2);

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
