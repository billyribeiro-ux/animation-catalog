/**
 * Multi-plane parallax diorama. Six illustrated planes (sky, moon, two fog banks, three
 * ridgelines) sit at increasing translateZ depths inside one preserve-3d stage. The pointer
 * rotates and shifts the whole stack, and each plane is additionally translated in proportion
 * to its depth, so every ridge separates from the one behind it by its own Z. A slow idle
 * drift keeps the valley breathing when the pointer is still. gsap.quickTo keeps the motion
 * travelling smoothly after the pointer stops.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const MAX_TILT_Y = 20; // deg the stack turns left and right
const MAX_TILT_X = 13; // deg the stack tips up and down
const SHIFT_X = 34;    // px the whole stack slides horizontally with the pointer
const SHIFT_Y = 16;    // px the whole stack slides vertically with the pointer
const PARALLAX = 0.28; // px of per-layer translation per px of depth, per unit pointer
const FOLLOW = 0.9;    // seconds the stack takes to catch up
// ----------------------------------------------------------------------------------------------

const driftEl = document.querySelector('[data-drift]');
const diorama = document.querySelector('[data-diorama]');

const rotX = gsap.quickTo(diorama, 'rotationX', { duration: FOLLOW, ease: 'power2.out' });
const rotY = gsap.quickTo(diorama, 'rotationY', { duration: FOLLOW, ease: 'power2.out' });
const shiftX = gsap.quickTo(diorama, 'x', { duration: FOLLOW, ease: 'power2.out' });
const shiftY = gsap.quickTo(diorama, 'y', { duration: FOLLOW, ease: 'power2.out' });

const layers = [...document.querySelectorAll('.layer')].map((el) => ({
  depth: parseFloat(el.dataset.depth || '0'),
  setX: gsap.quickSetter(el, 'x', 'px'),
  setY: gsap.quickSetter(el, 'y', 'px'),
}));

// Idle drift: the valley breathes slowly even when the pointer is still.
gsap.to(driftEl, { y: 14, duration: 5.2, yoyo: true, repeat: -1, ease: 'sine.inOut' });
gsap.to(driftEl, { x: -12, rotationZ: 0.5, duration: 7.4, yoyo: true, repeat: -1, ease: 'sine.inOut' });

window.addEventListener('pointermove', (event) => {
  const nx = gsap.utils.clamp(-1.2, 1.2, (event.clientX / window.innerWidth) * 2 - 1);
  const ny = gsap.utils.clamp(-1.2, 1.2, (event.clientY / window.innerHeight) * 2 - 1);
  rotY(nx * MAX_TILT_Y);
  rotX(-ny * MAX_TILT_X);
  shiftX(-nx * SHIFT_X);
  shiftY(-ny * SHIFT_Y);
  for (const layer of layers) {
    layer.setX(-nx * layer.depth * PARALLAX);
    layer.setY(-ny * layer.depth * PARALLAX * 0.45);
  }
});
