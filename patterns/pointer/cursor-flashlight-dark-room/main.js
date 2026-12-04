/**
 * Flashlight in a dark room. The gallery wall is always painted; on top of it a darkness
 * layer with a soft radial hole and a warm screen-blended glow both follow an eased pointer
 * position, so moving the pointer reads as sweeping a torch beam across the wall, with a
 * lit pool, a penumbra and a faint flicker.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BEAM = 470; // px radius of the fully lit pool
const SPREAD = 1.9; // how many beam radii the penumbra fades across
const GLOW = 430; // px radius of the warm tint layer
const FOLLOW = 0.22; // 0-1 easing toward the pointer
const FLICKER = 0.06; // depth of the beam intensity wobble
// ---------------------------------------------------------------------------------------------

const dark = document.querySelector('[data-dark]');
const glow = document.querySelector('[data-glow]');

let targetX = window.innerWidth / 2;
let targetY = window.innerHeight * 0.46;
let x = targetX;
let y = targetY;

function paint() {
  const reach = BEAM * SPREAD;
  dark.style.background = `radial-gradient(${reach.toFixed(0)}px circle at ${x.toFixed(1)}px ${y.toFixed(1)}px, rgba(8, 5, 2, 0) ${(100 * 0.72 / SPREAD).toFixed(1)}%, rgba(8, 5, 2, 0.16) ${(100 * 1.02 / SPREAD).toFixed(1)}%, rgba(8, 5, 2, 0.62) ${(100 * 1.46 / SPREAD).toFixed(1)}%, rgba(6, 4, 2, 0.972) ${(100 * 1.9 / SPREAD).toFixed(1)}%)`;
  glow.style.background = `radial-gradient(${GLOW}px circle at ${x.toFixed(1)}px ${y.toFixed(1)}px, rgba(255, 216, 150, 0.5), rgba(255, 168, 88, 0.16) 48%, rgba(255, 140, 60, 0) 74%)`;
}

window.addEventListener('pointermove', (e) => {
  targetX = e.clientX;
  targetY = e.clientY;
});

function frame(now) {
  x += (targetX - x) * FOLLOW;
  y += (targetY - y) * FOLLOW;
  glow.style.opacity = (
    1 - FLICKER * (0.5 + 0.5 * Math.sin(now * 0.011)) - FLICKER * 0.5 * Math.sin(now * 0.029)
  ).toFixed(3);
  paint();
  requestAnimationFrame(frame);
}

paint();
requestAnimationFrame(frame);
