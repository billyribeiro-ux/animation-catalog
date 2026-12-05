/**
 * Slingshot stretch. The poster is an elastic body on its pin. While held, its offset is a
 * stiff spring toward a capped share of the pull, and a stretch scalar grows with travel so
 * the sheet elongates along the pull axis while thinning across it. On release the offset
 * springs home on a very underdamped spring (the overshoot) and the stretch scalar rings
 * down on an even softer spring, which reads as a jelly wobble running out of the sheet.
 */

// --- Tunables ---------------------------------------------------------------------------------
const ELASTIC = 0.6; // share of the pull the poster follows while held
const MAX_PULL = 165; // px cap on the poster's travel while held
const HOLD_STIFF = 130; // offset spring while held
const HOLD_DAMP = 17;
const SNAP_STIFF = 130; // offset spring after release; SNAP_DAMP gives the overshoot
const SNAP_DAMP = 7.5;
const WOBBLE_STIFF = 60; // stretch spring; WOBBLE_DAMP leaves it ringing (the jelly)
const WOBBLE_DAMP = 2.6;
const STRETCH = 0.0016; // elongation per px of travel
const SQUASH = 0.42; // how much the long axis thins the short one
const ANGLE_STIFF = 90; // spring that straightens the stretch axis after release
const ANGLE_DAMP = 6;
const BASE_TILT = -2; // deg, the poster hangs slightly crooked on its pin
// ---------------------------------------------------------------------------------------------

const poster = document.querySelector('[data-poster]');

let ox = 0;
let oy = 0;
let vx = 0;
let vy = 0;
let stretch = 0;
let vStretch = 0;
let angle = 0;
let vAngle = 0;
let held = false;
const anchor = { x: 0, y: 0 };
const pointer = { x: 0, y: 0 };

function measure() {
  anchor.x = poster.offsetLeft + poster.offsetWidth / 2;
  anchor.y = poster.offsetTop + poster.offsetHeight / 2;
}

poster.addEventListener('pointerdown', (event) => {
  held = true;
  measure();
  pointer.x = event.clientX;
  pointer.y = event.clientY;
  const pull = Math.hypot(pointer.x - anchor.x, pointer.y - anchor.y);
  if (pull > 8) angle = Math.atan2(pointer.y - anchor.y, pointer.x - anchor.x);
  vAngle = 0;
  if (poster.setPointerCapture) poster.setPointerCapture(event.pointerId);
});

window.addEventListener(
  'pointermove',
  (event) => {
    pointer.x = event.clientX;
    pointer.y = event.clientY;
  },
  { passive: true }
);

const release = () => {
  held = false;
};
window.addEventListener('pointerup', release);
window.addEventListener('pointercancel', release);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
  last = now;
  const kO = held ? HOLD_STIFF : SNAP_STIFF;
  const cO = held ? HOLD_DAMP : SNAP_DAMP;
  let tx = 0;
  let ty = 0;
  let targetA = 0;
  if (held) {
    let px = (pointer.x - anchor.x) * ELASTIC;
    let py = (pointer.y - anchor.y) * ELASTIC;
    const m = Math.hypot(px, py);
    if (m > MAX_PULL) {
      px = (px / m) * MAX_PULL;
      py = (py / m) * MAX_PULL;
    }
    tx = px;
    ty = py;
    const raw = Math.atan2(pointer.y - anchor.y, pointer.x - anchor.x);
    if (Math.hypot(pointer.x - anchor.x, pointer.y - anchor.y) > 24) targetA = raw;
  }
  const steps = Math.min(40, Math.max(1, Math.round(dt / 0.008)));
  const h = dt / steps;
  for (let i = 0; i < steps; i++) {
    vx += (kO * (tx - ox) - cO * vx) * h;
    vy += (kO * (ty - oy) - cO * vy) * h;
    ox += vx * h;
    oy += vy * h;
    const targetS = Math.hypot(ox, oy) * STRETCH;
    vStretch += (WOBBLE_STIFF * (targetS - stretch) - WOBBLE_DAMP * vStretch) * h;
    stretch += vStretch * h;
    if (held) {
      vAngle = 0;
      angle += (targetA - angle) * Math.min(1, 12 * h);
    } else {
      vAngle += (-ANGLE_STIFF * angle - ANGLE_DAMP * vAngle) * h;
      angle += vAngle * h;
    }
  }
  const bob = held ? 0 : Math.sin(now * 0.0012) * 3;
  const renderX = ox;
  const renderY = oy + bob;
  const aDeg = (angle * 180) / Math.PI;
  const baseDeg = BASE_TILT;
  poster.style.transform =
    `translate(${renderX.toFixed(2)}px, ${renderY.toFixed(2)}px) ` +
    `rotate(${aDeg.toFixed(3)}deg) scale(${(1 + stretch).toFixed(4)}, ${(1 - stretch * SQUASH).toFixed(4)}) ` +
    `rotate(${(-aDeg).toFixed(3)}deg) rotate(${baseDeg}deg)`;
  const travel = Math.hypot(renderX, renderY);
  poster.style.boxShadow =
    `${(-renderX * 0.55).toFixed(1)}px ${(-renderY * 0.5 + 30).toFixed(1)}px ` +
    `${(40 + travel * 0.4).toFixed(1)}px rgba(6, 12, 60, 0.6)`;
  requestAnimationFrame(frame);
}
measure();
requestAnimationFrame(frame);
