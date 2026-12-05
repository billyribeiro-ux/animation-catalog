/**
 * Record jacket tilt with disc slide. The whole jacket-plus-vinyl unit leans toward the
 * pointer in 3D; on hover the inner record slides partway out of the sleeve (xPercent via
 * gsap.quickTo) and spins up, easing back down and home when the pointer leaves. The spin is
 * a wall-clock rotation so it survives slow software rendering.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SLIDE = 40;      // % of its own width the record slides out
const SPIN_OUT = 240;  // deg/s while the record is out
const SPIN_IN = 20;    // deg/s while mostly inside the sleeve
const SPIN_RAMP = 2.2; // how quickly the spin changes
const MAX_TILT_Y = 10; // deg the unit leans left and right
const MAX_TILT_X = 7;  // deg the unit leans up and down
const FOLLOW = 0.8;    // seconds the tilt takes to catch up
// ----------------------------------------------------------------------------------------------

const station = document.querySelector('[data-station]');
const unit = document.querySelector('[data-unit]');
const vinyl = document.querySelector('[data-vinyl]');

const rotX = gsap.quickTo(unit, 'rotationX', { duration: FOLLOW, ease: 'power3.out' });
const rotY = gsap.quickTo(unit, 'rotationY', { duration: FOLLOW, ease: 'power3.out' });
const slide = gsap.quickTo(vinyl, 'xPercent', { duration: 1.15, ease: 'power3.out' });

let out = false;
station.addEventListener('pointerenter', () => {
  out = true;
  slide(SLIDE);
});
station.addEventListener('pointerleave', () => {
  out = false;
  slide(0);
});

let bounds = null;
const measure = () => {
  bounds = station.getBoundingClientRect();
};
measure();
window.addEventListener('resize', measure);

window.addEventListener('pointermove', (event) => {
  if (!bounds) return;
  const nx = gsap.utils.clamp(-1, 1, ((event.clientX - bounds.left) / bounds.width) * 2 - 1);
  const ny = gsap.utils.clamp(-1, 1, ((event.clientY - bounds.top) / bounds.height) * 2 - 1);
  rotY(nx * MAX_TILT_Y);
  rotX(-ny * MAX_TILT_X);
});

// Wall-clock spin: the record's angle integrates real time, not frame time.
let angle = 0;
let spin = SPIN_IN;
const setRot = gsap.quickSetter(vinyl, 'rotation', 'deg');
let last = performance.now();

function tick(now) {
  const dt = Math.min(0.4, Math.max(0.001, (now - last) / 1000));
  last = now;
  const goal = out ? SPIN_OUT : SPIN_IN;
  spin += (goal - spin) * Math.min(1, dt * SPIN_RAMP);
  angle = (angle + spin * dt) % 360;
  setRot(angle);
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
