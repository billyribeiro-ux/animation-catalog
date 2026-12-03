/**
 * Rotating prism headline: a 3D triangular prism of three headlines rotates
 * 120 degrees per beat around the X axis with crisp angle-based face shading.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const STEP_DURATION = 0.75; // seconds for each 120-degree rotation
const HOLD_DURATION = 0.45; // seconds each face rests before turning
const EASE = 'power3.inOut';
const MAX_SHADE = 0.72; // darkness of a face turned away from the viewer
// ---------------------------------------------------------------------------------------------

const scene = document.querySelector('[data-scene]');
const prism = document.querySelector('[data-prism]');
const faces = [...document.querySelectorAll('[data-face]')];
const shades = faces.map((f) => f.querySelector('[data-shade]'));
const angleOut = document.querySelector('[data-angle]');

const state = { angle: 0 };
let radius = 40;

function layoutPrism() {
  const height = scene.clientHeight || 120;
  // Inscribed radius of an equilateral triangle with side = height: h / (2 * tan(60deg))
  radius = height / (2 * Math.tan(Math.PI / 3));
  faces.forEach((face, i) => {
    face.style.transform = `rotateX(${i * 120}deg) translateZ(${radius.toFixed(2)}px)`;
  });
  applyAngle();
}

function applyAngle() {
  prism.style.transform = `translateZ(${-radius.toFixed(2)}px) rotateX(${state.angle.toFixed(2)}deg)`;
  const norm = ((state.angle % 360) + 360) % 360;
  angleOut.textContent = `${String(Math.round(norm)).padStart(3, '0')}°`;

  faces.forEach((_, i) => {
    const faceAngle = ((i * 120 + state.angle) * Math.PI) / 180;
    const facing = Math.max(0, Math.cos(faceAngle));
    shades[i].style.opacity = ((1 - facing) * MAX_SHADE).toFixed(3);
  });
}

layoutPrism();
window.addEventListener('resize', layoutPrism);

const tl = gsap.timeline({ repeat: -1 });
for (let step = 1; step <= 3; step++) {
  tl.to(state, {
    angle: -step * 120,
    duration: STEP_DURATION,
    ease: EASE,
    onUpdate: applyAngle,
  });
  tl.to(state, {
    angle: -step * 120,
    duration: HOLD_DURATION,
    ease: 'none',
    onUpdate: applyAngle,
  });
}
