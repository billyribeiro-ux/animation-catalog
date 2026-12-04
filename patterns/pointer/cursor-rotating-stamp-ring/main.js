/**
 * Rotating stamp cursor: a circular SVG text ring orbits centred on the pointer, idling at a
 * slow spin. Every press adds angular velocity, so the stamp whirls up and then grinds back
 * down to its idle speed with friction, with a small scale punch on impact.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BASE_SPEED = 42; // deg/s idle spin
const BOOST = 640; // deg/s of angular velocity added per press
const MAX_SPEED = 900; // ceiling for the spin
const FRICTION = 1.9; // how quickly the boost decays back to idle
const FOLLOW = 13; // exponential follow rate toward the pointer
const PUNCH = 0.16; // scale dip on press
// ---------------------------------------------------------------------------------------------

const stamp = document.querySelector('[data-stamp]');
const svg = document.querySelector('[data-stamp-svg]');

const pointer = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
const pos = { x: pointer.x, y: pointer.y };
let angle = 0;
let speed = BASE_SPEED;
let punch = 0;

window.addEventListener('pointermove', (event) => {
  pointer.x = event.clientX;
  pointer.y = event.clientY;
});

window.addEventListener('pointerdown', () => {
  speed = Math.min(MAX_SPEED, speed + BOOST);
  punch = 1;
});

let last = performance.now();
function frame(now) {
  const dt = Math.min((now - last) / 1000, 0.25);
  last = now;

  speed += (BASE_SPEED - speed) * (1 - Math.exp(-FRICTION * dt));
  angle = (angle + speed * dt) % 360;
  punch *= Math.exp(-6 * dt);

  const a = 1 - Math.exp(-FOLLOW * dt);
  pos.x += (pointer.x - pos.x) * a;
  pos.y += (pointer.y - pos.y) * a;

  stamp.style.transform = `translate3d(${pos.x}px, ${pos.y}px, 0)`;
  svg.style.transform = `rotate(${angle}deg) scale(${1 - PUNCH * punch})`;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
