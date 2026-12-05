/**
 * Exit-velocity fling.
 *
 * The pointer's smoothed velocity is measured on every move. When the pointer passes from
 * one tile to another, the tile it departs inherits a share of that velocity as a fling and
 * the tile it enters catches a smaller nudge; lightly damped springs then carry each piece
 * back to its cell with a soft overshoot.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SPRING_K = 12; // stiffness of the return spring (1/s^2)
const SPRING_C = 2.2; // damping of the return spring (1/s)
const SPIN_K = 7; // stiffness of the rotation spring
const SPIN_C = 1.6; // damping of the rotation spring
const FLING_SHARE = 0.5; // share of pointer speed handed to the departed tile
const FLING_CAP = 460; // max launch speed, px/s
const ENTER_SHARE = 0.25; // share of pointer speed handed to the tile it lands on
const ENTER_CAP = 260; // max entry nudge speed, px/s
const SPIN_SHARE = 0.03; // degrees per px/s of horizontal speed
const SPIN_CAP = 16; // max spin rate, deg/s
// ---------------------------------------------------------------------------------------------

const clamp = (value, limit) => Math.max(-limit, Math.min(limit, value));
const tiles = [...document.querySelectorAll('.tile')].map((el) => ({
  el,
  x: 0,
  y: 0,
  vx: 0,
  vy: 0,
  r: 0,
  vr: 0,
  live: false,
}));
const stateOf = (el) => (el ? tiles.find((tile) => tile.el === el) : null);

let hovered = null;
let lx = null;
let ly = null;
let lt = 0;
let svx = 0;
let svy = 0;

function fling(tile, share, cap) {
  tile.vx += clamp(svx * share, cap);
  tile.vy += clamp(svy * share, cap);
  tile.vr += clamp(svx * SPIN_SHARE, SPIN_CAP);
}

window.addEventListener('pointermove', (event) => {
  const t = performance.now();
  if (lx !== null) {
    const dt = Math.max(4, t - lt) / 1000;
    svx += ((event.clientX - lx) / dt - svx) * 0.45;
    svy += ((event.clientY - ly) / dt - svy) * 0.45;
  }
  lx = event.clientX;
  ly = event.clientY;
  lt = t;
  const under = document.elementFromPoint(event.clientX, event.clientY);
  const next = stateOf(under && under.closest('.tile'));
  if (next !== hovered) {
    if (hovered) fling(hovered, FLING_SHARE, FLING_CAP);
    if (next) fling(next, ENTER_SHARE, ENTER_CAP);
    hovered = next;
  }
});
document.documentElement.addEventListener('pointerleave', () => {
  if (hovered) {
    fling(hovered, FLING_SHARE, FLING_CAP);
    hovered = null;
  }
});

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.033, Math.max(0.001, (now - last) / 1000));
  last = now;
  for (const t of tiles) {
    t.vx += (-(SPRING_K * t.x) - SPRING_C * t.vx) * dt;
    t.vy += (-(SPRING_K * t.y) - SPRING_C * t.vy) * dt;
    t.vr += (-(SPIN_K * t.r) - SPIN_C * t.vr) * dt;
    t.x += t.vx * dt;
    t.y += t.vy * dt;
    t.r += t.vr * dt;
    const rest =
      Math.abs(t.x) < 0.05 &&
      Math.abs(t.y) < 0.05 &&
      Math.abs(t.r) < 0.05 &&
      Math.abs(t.vx) < 0.5 &&
      Math.abs(t.vy) < 0.5 &&
      Math.abs(t.vr) < 0.5;
    if (rest) {
      if (t.live) {
        t.live = false;
        t.x = 0;
        t.y = 0;
        t.r = 0;
        t.vx = 0;
        t.vy = 0;
        t.vr = 0;
        t.el.style.transform = '';
      }
    } else {
      t.live = true;
      t.el.style.transform = `translate3d(${t.x.toFixed(2)}px, ${t.y.toFixed(2)}px, 0) rotate(${t.r.toFixed(2)}deg)`;
    }
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
