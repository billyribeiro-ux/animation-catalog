/**
 * Elastic jelly cursor: the dot chases the pointer on an underdamped spring, so it overshoots
 * and rebounds when the pointer stops. Its speed stretches the dot along the velocity vector
 * and squashes it sideways, rotated to the direction of travel.
 */

// --- Tunables ---------------------------------------------------------------------------------
const K = 190; // spring stiffness toward the pointer
const DAMP = 12.5; // spring damping; lower means a longer wobble
const SPEED_REF = 800; // px/s of spring velocity that reaches full stretch
const STRETCH_MAX = 0.85; // most the dot may stretch along its velocity
const ANGLE_RATE = 20; // how quickly the stretch direction turns
// ---------------------------------------------------------------------------------------------

const jelly = document.querySelector('[data-jelly]');
const DOT = jelly.offsetWidth || 44;

const target = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
const pos = { x: target.x, y: target.y };
const vel = { x: 0, y: 0 };
let angle = 0;
let stretch = 0;

window.addEventListener('pointermove', (event) => {
  target.x = event.clientX;
  target.y = event.clientY;
});

let last = performance.now();
function frame(now) {
  const dt = Math.min((now - last) / 1000, 0.1);
  last = now;

  // Substep the spring so it stays stable and still rebounds at low frame rates.
  const steps = Math.max(1, Math.ceil(dt / (1 / 240)));
  const h = dt / steps;
  for (let i = 0; i < steps; i++) {
    vel.x += ((target.x - pos.x) * K - vel.x * DAMP) * h;
    vel.y += ((target.y - pos.y) * K - vel.y * DAMP) * h;
    pos.x += vel.x * h;
    pos.y += vel.y * h;
  }

  const speed = Math.hypot(vel.x, vel.y);
  const wanted = Math.min(STRETCH_MAX, speed / SPEED_REF);
  stretch += (wanted - stretch) * (1 - Math.exp(-18 * dt));

  if (speed > 40) {
    const wantedAngle = Math.atan2(vel.y, vel.x);
    let delta = wantedAngle - angle;
    while (delta > Math.PI) delta -= Math.PI * 2;
    while (delta < -Math.PI) delta += Math.PI * 2;
    angle += delta * (1 - Math.exp(-ANGLE_RATE * dt));
  }

  const sx = 1 + stretch;
  const sy = 1 - stretch * 0.6;
  jelly.style.transform = `translate3d(${pos.x - DOT / 2}px, ${pos.y - DOT / 2}px, 0) rotate(${angle}rad) scale(${sx}, ${sy})`;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
