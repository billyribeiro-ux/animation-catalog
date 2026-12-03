/**
 * Velocity marquee.
 *
 * Scrolling the page — with a wheel, a trackpad or the gate's programmatic jumps — feeds a
 * pixel accumulator that is consumed at a capped rate, so even an instant jump reads as a
 * burst of velocity. The smoothed velocity drives both the rows' extra speed and a skew:
 * hard scrolling leans the type, easing off lets it relax back to the base drift. Rows run
 * in alternating directions and wrap over one repeated segment of text.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BASE_SPEED = 55; // px/s each row drifts on its own
const RATE = 1500; // px/s ceiling for consuming a scroll jump
const VELOCITY_GAIN = 1.2; // how much smoothed scroll velocity feeds the rows
const SKEW_GAIN = 0.011; // degrees of skew per px/s of velocity
const SKEW_MAX = 13; // cap on the skew
const SMOOTH_TAU = 8; // smoothing constant for the velocity
const REPEATS = 6; // copies of each phrase used to measure one wrap segment
// ---------------------------------------------------------------------------------------------

const rows = [...document.querySelectorAll('[data-dir]')].map((row) => ({
  row,
  dir: Number(row.dataset.dir) || 1,
  inner: row.querySelector('.row-inner'),
  x: 0,
  segW: 1,
}));

function measure() {
  rows.forEach((r) => {
    if (!r.prepared) {
      r.base = r.inner.textContent;
      r.inner.textContent = r.base.repeat(REPEATS);
      r.prepared = true;
    }
    r.segW = Math.max(1, r.inner.scrollWidth / REPEATS);
  });
}

const clampMag = (value, limit) => Math.max(-limit, Math.min(limit, value));

// Start immediately — the loop must not wait on font loading; re-measure when fonts land.

let lastY = window.scrollY;
let pending = 0;
let sv = 0;
let prev = performance.now();

function frame(now) {
  const dt = Math.min(0.05, Math.max(0.001, (now - prev) / 1000));
  prev = now;
  const y = window.scrollY;
  pending += y - lastY;
  lastY = y;
  const flow = clampMag(pending, RATE * dt);
  pending -= flow;
  sv += (flow / dt - sv) * (1 - Math.exp(-SMOOTH_TAU * dt));
  const skew = clampMag(-sv * SKEW_GAIN, SKEW_MAX);
  for (const r of rows) {
    r.x += (BASE_SPEED + sv * VELOCITY_GAIN) * r.dir * dt;
    while (r.x <= -r.segW) r.x += r.segW;
    while (r.x > 0) r.x -= r.segW;
    r.row.style.transform = `translate3d(${r.x.toFixed(2)}px, 0, 0) skewX(${skew.toFixed(2)}deg)`;
  }
  requestAnimationFrame(frame);
}

measure();
prev = performance.now();
requestAnimationFrame(frame);
document.fonts.ready.then(measure);
window.addEventListener('resize', measure);
