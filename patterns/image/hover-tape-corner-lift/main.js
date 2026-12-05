/**
 * Tape corner lift. The print leans toward the pointer in 3D while its four sticky-tape
 * corners peel upward around their outer ends. The lean chases the pointer through a
 * damped lerp inside a requestAnimationFrame loop, so it is still settling half a second
 * after the pointer stops moving.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const TILT = 12; // degrees the sheet leans toward the pointer
const MAX_SHIFT = 9; // px the sheet slides toward the pointer
const FOLLOW = 6.5; // damping rate of the pointer chase (1/s)
const LIFT_ROT = -72; // tape fold angle around its outer end
const LIFT_Z = 18; // px each tape rides toward the viewer as it peels
const PEEL_DURATION = 0.95; // seconds one tape takes to peel
const PEEL_EASE = 'back.out(1.6)';
const STAGGER = 0.055; // seconds between corner peels
// ---------------------------------------------------------------------------------------------

const print = document.querySelector('[data-print]');
const tapes = gsap.utils.toArray('[data-tape]');
const shade = document.querySelector('[data-shade]');

const CORNERS = [
  { cls: 't-tl', rot: 45, origin: '0% 50%' },
  { cls: 't-tr', rot: -45, origin: '100% 50%' },
  { cls: 't-bl', rot: -45, origin: '0% 50%' },
  { cls: 't-br', rot: 45, origin: '100% 50%' },
];
tapes.forEach((tape) => {
  const corner = CORNERS.find((c) => tape.classList.contains(c.cls));
  gsap.set(tape, { rotationZ: corner.rot, transformOrigin: corner.origin, rotationX: 0, z: 0 });
});
gsap.set(print, { rotationZ: -1.4 });

const target = { rx: 0, ry: 0, x: 0 };
const current = { rx: 0, ry: 0, x: 0 };

print.addEventListener('pointermove', (event) => {
  const rect = print.getBoundingClientRect();
  const nx = gsap.utils.clamp(-1, 1, ((event.clientX - rect.left) / rect.width) * 2 - 1);
  const ny = gsap.utils.clamp(-1, 1, ((event.clientY - rect.top) / rect.height) * 2 - 1);
  target.ry = nx * TILT;
  target.rx = ny * TILT;
  target.x = nx * MAX_SHIFT;
});

print.addEventListener('pointerenter', () => {
  gsap.to(tapes, { rotationX: LIFT_ROT, z: LIFT_Z, duration: PEEL_DURATION, ease: PEEL_EASE, stagger: STAGGER });
  gsap.to(shade, { opacity: 0.7, duration: 0.6 });
  gsap.to(print, { y: -6, duration: 0.6, ease: 'power2.out' });
});

print.addEventListener('pointerleave', () => {
  target.rx = 0;
  target.ry = 0;
  target.x = 0;
  gsap.to(tapes, { rotationX: 0, z: 0, duration: 0.7, ease: 'power2.inOut', stagger: STAGGER });
  gsap.to(shade, { opacity: 0.45, duration: 0.6 });
  gsap.to(print, { y: 0, duration: 0.6, ease: 'power2.out' });
});

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.09, (now - last) / 1000);
  last = now;
  const k = 1 - Math.exp(-FOLLOW * dt);
  current.rx += (target.rx - current.rx) * k;
  current.ry += (target.ry - current.ry) * k;
  current.x += (target.x - current.x) * k;
  gsap.set(print, { rotationX: current.rx, rotationY: current.ry, x: current.x });
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
