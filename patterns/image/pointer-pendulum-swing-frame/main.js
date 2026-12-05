/**
 * Pendulum frame. A framed print hangs from a nail on a cord. While held, the angle is a
 * damped spring toward the hand's direction from the pin, so the frame trails the drag and
 * overshoots it slightly. On release the spring hands its angular velocity to a gravity
 * pendulum integrated around the pin, which swings with air drag and settles in a few laps.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CORD = 118; // px, cord length from nail to the frame's top edge
const FRAME_W = 400; // px, printed frame width
const FRAME_H = 500; // px, printed frame height (mat + print)
const GRAVITY = 3600; // px/s², pull of gravity on the free swing
const DAMPING = 0.55; // 1/s, air drag on the free swing
const GRAB_STIFF = 64; // spring stiffness while the frame is held
const GRAB_DAMP = 11; // spring damping while held (slightly underdamped: it trails)
const MAX_HOLD = 1.25; // rad, furthest the hand may pull the frame from vertical
const SWAY = 0.012; // rad, amplitude of the idle sway so the room never feels frozen
// ---------------------------------------------------------------------------------------------

const ARM = CORD + FRAME_H / 2; // nail to centre of mass, the pendulum's arm

const wall = document.querySelector('[data-wall]');
const hang = document.querySelector('[data-hang]');
const frameEl = document.querySelector('[data-frame]');
const nail = document.querySelector('[data-nail]');

let theta = 0;
let omega = 0;
let held = false;
let targetTheta = 0;
const pin = { x: 0, y: 0 };
const pointer = { x: 0, y: 0 };

function layout() {
  pin.x = Math.round(wall.clientWidth * 0.44);
  pin.y = Math.round(Math.max(44, wall.clientHeight * 0.085));
  nail.style.left = `${pin.x - 6}px`;
  nail.style.top = `${pin.y - 6}px`;
}

function aim() {
  if (!held) return;
  const dx = pointer.x - pin.x;
  const dy = Math.max(40, pointer.y - pin.y);
  targetTheta = Math.max(-MAX_HOLD, Math.min(MAX_HOLD, Math.atan2(dx, dy)));
}

wall.addEventListener('pointerdown', (event) => {
  if (!event.target.closest('.art-frame')) return;
  held = true;
  pointer.x = event.clientX;
  pointer.y = event.clientY;
  aim();
  if (frameEl.setPointerCapture) frameEl.setPointerCapture(event.pointerId);
});

window.addEventListener(
  'pointermove',
  (event) => {
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    aim();
  },
  { passive: true }
);

const release = () => {
  held = false;
};
window.addEventListener('pointerup', release);
window.addEventListener('pointercancel', release);

new ResizeObserver(layout).observe(wall);
layout();

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
  last = now;
  const steps = Math.min(40, Math.max(1, Math.round(dt / 0.008)));
  const h = dt / steps;
  for (let i = 0; i < steps; i++) {
    let alpha;
    if (held) {
      alpha = GRAB_STIFF * (targetTheta - theta) - GRAB_DAMP * omega;
    } else {
      alpha = -(GRAVITY / ARM) * Math.sin(theta) - DAMPING * omega;
    }
    omega += alpha * h;
    theta += omega * h;
  }
  const sway = held ? 0 : Math.sin(now * 0.0011) * SWAY;
  const deg = ((theta + sway) * 180) / Math.PI;
  hang.style.transform = `translate(${pin.x}px, ${pin.y}px) rotate(${deg}deg)`;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
