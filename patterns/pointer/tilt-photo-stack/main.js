/**
 * 3D tilt & fan-out photo stack.
 *
 * Three stacked cards rest with subtle deck offsets. On pointer move across the stage,
 * they fan out at distinct Z-rotations and tilt in 3D toward the pointer with layered parallax.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FAN_SPREAD = 128; // px horizontal spread for left/right cards when fanned
const FAN_ROTATION = 14; // degrees of Z rotation for outer cards when fanned
const MAX_TILT = 16; // max rotateX / rotateY tilt in degrees
const PARALLAX_DEPTH = 26; // px pointer parallax shift per depth layer
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stack]');
const cards = [...document.querySelectorAll('[data-card]')];

const restPos = [
  { x: -16, y: 12, rotZ: -5, scale: 0.95 },
  { x: 14, y: 6, rotZ: 4, scale: 0.975 },
  { x: 0, y: 0, rotZ: -1, scale: 1 },
];

function applyRest() {
  cards.forEach((card, i) => {
    const r = restPos[i];
    gsap.to(card, {
      x: r.x,
      y: r.y,
      rotation: r.rotZ,
      rotationX: 0,
      rotationY: 0,
      scale: r.scale,
      duration: 0.75,
      ease: 'power3.out',
    });
  });
}

// Set initial resting stack immediately
cards.forEach((card, i) => {
  const r = restPos[i];
  gsap.set(card, { x: r.x, y: r.y, rotation: r.rotZ, scale: r.scale });
});

stage.addEventListener('pointermove', (event) => {
  const rect = stage.getBoundingClientRect();
  const nx = ((event.clientX - rect.left) / rect.width) * 2 - 1; // -1..1
  const ny = ((event.clientY - rect.top) / rect.height) * 2 - 1; // -1..1

  cards.forEach((card, i) => {
    const slot = i - 1; // -1, 0, 1
    const depth = (i + 1) / cards.length;
    const targetX = slot * FAN_SPREAD + nx * PARALLAX_DEPTH * depth;
    const targetY = Math.abs(slot) * 18 + ny * PARALLAX_DEPTH * depth - 8;
    const targetRotZ = slot * FAN_ROTATION + nx * 6;
    const targetRotX = -ny * MAX_TILT * (0.65 + depth * 0.45);
    const targetRotY = nx * MAX_TILT * (0.65 + depth * 0.45);

    gsap.to(card, {
      x: targetX,
      y: targetY,
      rotation: targetRotZ,
      rotationX: targetRotX,
      rotationY: targetRotY,
      scale: i === 2 ? 1.03 : 0.97,
      duration: 0.55,
      ease: 'power3.out',
      overwrite: 'auto',
    });
  });
});

stage.addEventListener('pointerleave', applyRest);
