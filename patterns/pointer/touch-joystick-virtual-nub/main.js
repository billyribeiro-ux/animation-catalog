/**
 * Virtual joystick: a press spawns the stick at the contact point, the nub rides the pointer
 * clamped inside the base ring, and a rover marker on the grid steers by the stick vector.
 * Release fades the stick while the deflection eases back to zero.
 */

// --- Tunables ---------------------------------------------------------------------------------
const RING_RADIUS = 78; // px of travel the nub has inside the base ring
const DEAD_ZONE = 0.16; // fraction of the ring ignored before the rover steers
const ROVER_SPEED = 240; // px per second at full deflection
const FOLLOW = 14; // how quickly the reported vector chases the raw pointer (1/s)
const RETURN_TIME = 0.7; // seconds for the deflection to ease home after release
const HOME = { x: 0.38, y: 0.62 }; // rover rest position, as a share of the stage
// ----------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const stick = document.querySelector('.stick');
const nub = document.querySelector('.nub');
const rover = document.querySelector('.rover');
const readAngle = document.querySelector('[data-angle]');
const readMag = document.querySelector('[data-mag]');

let pointerId = null;
const origin = { x: 0, y: 0 };
const raw = { x: 0, y: 0 }; // raw deflection from the pointer, -1..1
const out = { x: 0, y: 0 }; // smoothed deflection the rover actually uses
const pos = { x: 0, y: 0 }; // rover position
let heading = -Math.PI / 2;

function setNub(dx, dy) {
  nub.style.transform = `translate(calc(-50% + ${dx.toFixed(1)}px), calc(-50% + ${dy.toFixed(1)}px))`;
}

stage.addEventListener('pointerdown', (event) => {
  if (pointerId !== null) return;
  pointerId = event.pointerId;
  stage.setPointerCapture(pointerId);
  origin.x = event.clientX;
  origin.y = event.clientY;
  raw.x = 0;
  raw.y = 0;
  setNub(0, 0);
  stick.style.left = `${event.clientX}px`;
  stick.style.top = `${event.clientY}px`;
  stick.classList.remove('is-gone');
  stick.classList.add('is-live');
});

stage.addEventListener('pointermove', (event) => {
  if (event.pointerId !== pointerId) return;
  let dx = event.clientX - origin.x;
  let dy = event.clientY - origin.y;
  const len = Math.hypot(dx, dy);
  if (len > RING_RADIUS) {
    dx = (dx / len) * RING_RADIUS;
    dy = (dy / len) * RING_RADIUS;
  }
  setNub(dx, dy);
  raw.x = dx / RING_RADIUS;
  raw.y = dy / RING_RADIUS;
});

const release = (event) => {
  if (event.pointerId !== pointerId) return;
  pointerId = null;
  stick.classList.remove('is-live');
  stick.classList.add('is-gone');
};
stage.addEventListener('pointerup', release);
stage.addEventListener('pointercancel', release);

pos.x = stage.clientWidth * HOME.x;
pos.y = stage.clientHeight * HOME.y;
rover.style.transform = `translate(${pos.x}px, ${pos.y}px) translate(-50%, -50%) rotate(0deg)`;

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
  last = now;

  // With no pointer down, the deflection glides home over RETURN_TIME.
  if (pointerId === null) {
    const back = 1 - Math.exp((-dt * 3) / RETURN_TIME);
    raw.x -= raw.x * back;
    raw.y -= raw.y * back;
  }
  const chase = 1 - Math.exp(-dt * FOLLOW);
  out.x += (raw.x - out.x) * chase;
  out.y += (raw.y - out.y) * chase;

  const mag = Math.min(1, Math.hypot(out.x, out.y));
  if (mag > DEAD_ZONE) {
    const drive = (mag - DEAD_ZONE) / (1 - DEAD_ZONE);
    const angle = Math.atan2(out.y, out.x);
    let delta = angle - heading;
    while (delta > Math.PI) delta -= Math.PI * 2;
    while (delta < -Math.PI) delta += Math.PI * 2;
    heading += delta * (1 - Math.exp(-dt * 10));
    const w = stage.clientWidth;
    const h = stage.clientHeight;
    pos.x = Math.min(w - 70, Math.max(70, pos.x + Math.cos(heading) * ROVER_SPEED * drive * dt));
    pos.y = Math.min(h - 90, Math.max(90, pos.y + Math.sin(heading) * ROVER_SPEED * drive * dt));
  }

  rover.style.transform =
    `translate(${pos.x.toFixed(1)}px, ${pos.y.toFixed(1)}px) translate(-50%, -50%) ` +
    `rotate(${((heading * 180) / Math.PI + 90).toFixed(1)}deg)`;
  const deg = Math.round((((Math.atan2(out.y, out.x) * 180) / Math.PI + 360) % 360 + 360) % 360);
  readAngle.textContent = `${String(deg).padStart(3, '0')}\u00b0`;
  readMag.textContent = mag.toFixed(2);

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
