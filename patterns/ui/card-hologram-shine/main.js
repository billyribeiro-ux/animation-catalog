/**
 * Card hologram shine: pointer coordinates drive a 3D tilt, an iridescent rainbow foil
 * gradient angle and a specular glare highlight across a collector's pass card.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const MAX_TILT = 16; // degrees of maximum 3D tilt on X and Y axes
const FOLLOW_DURATION = 0.5; // seconds for the tilt and shine to ease toward the pointer
const FOIL_ACTIVE = 0.88; // foil layer opacity while hovered
const FOIL_REST = 0.32; // foil layer opacity at rest
// ---------------------------------------------------------------------------------------------

const card = document.querySelector('[data-holo-card]');
const state = { rx: 0, ry: 0, px: 50, py: 50, angle: 115, foil: FOIL_REST };

function apply() {
  card.style.transform = `rotateX(${state.rx.toFixed(2)}deg) rotateY(${state.ry.toFixed(2)}deg)`;
  card.style.setProperty('--px', `${state.px.toFixed(1)}%`);
  card.style.setProperty('--py', `${state.py.toFixed(1)}%`);
  card.style.setProperty('--angle', `${state.angle.toFixed(1)}deg`);
  card.style.setProperty('--foil-opacity', state.foil.toFixed(3));
}

function updateFromPointer(event) {
  const rect = card.getBoundingClientRect();
  const nx = Math.max(0, Math.min(1, (event.clientX - rect.left) / Math.max(1, rect.width)));
  const ny = Math.max(0, Math.min(1, (event.clientY - rect.top) / Math.max(1, rect.height)));

  gsap.to(state, {
    rx: (0.5 - ny) * MAX_TILT * 2,
    ry: (nx - 0.5) * MAX_TILT * 2,
    px: nx * 100,
    py: ny * 100,
    angle: 80 + nx * 110 + (ny - 0.5) * 40,
    foil: FOIL_ACTIVE,
    duration: FOLLOW_DURATION,
    ease: 'power2.out',
    overwrite: 'auto',
    onUpdate: apply,
  });
}

card.addEventListener('pointerenter', updateFromPointer);
card.addEventListener('pointermove', updateFromPointer);
card.addEventListener('pointerleave', () => {
  gsap.to(state, {
    rx: 0,
    ry: 0,
    px: 50,
    py: 50,
    angle: 115,
    foil: FOIL_REST,
    duration: 0.75,
    ease: 'power3.out',
    overwrite: 'auto',
    onUpdate: apply,
  });
});

apply();
