/**
 * Parallax layer rings.
 *
 * Shifts five nested concentric gradient rings proportionally to their depth index relative
 * to the pointer vector, creating a deep recessed optical well with smooth damped inertia.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const MAX_SHIFT = 108; // px maximum displacement of the deepest inner ring
const DEPTH_EXPONENT = 1.28; // nonlinear spacing curve between concentric layers
const SMOOTH = 0.14; // per-frame lerp factor for silky parallax settling
const SPECULAR_SHIFT = 26; // % shift applied to each ring's directional light highlight
// ---------------------------------------------------------------------------------------------

const well = document.querySelector('[data-well]');
const rings = [...document.querySelectorAll('[data-ring]')];
const offsetEl = document.querySelector('[data-offset]');

const state = { tx: 0, ty: 0, x: 0, y: 0 };

// Initialise all rings centered before motion starts
rings.forEach((ring) => {
  gsap.set(ring, { xPercent: -50, yPercent: -50, x: 0, y: 0 });
});

window.addEventListener('pointermove', (event) => {
  const rect = well.getBoundingClientRect();
  const cx = rect.left + rect.width * 0.5;
  const cy = rect.top + rect.height * 0.5;
  const radius = Math.max(rect.width * 0.65, 220);

  // Offset deeper rings away from the viewer's sightline for true recessed parallax
  state.tx = Math.max(-1, Math.min(1, (cx - event.clientX) / radius));
  state.ty = Math.max(-1, Math.min(1, (cy - event.clientY) / radius));
});

function tick() {
  state.x += (state.tx - state.x) * SMOOTH;
  state.y += (state.ty - state.y) * SMOOTH;

  const total = rings.length;
  rings.forEach((ring, index) => {
    const t = (index + 1) / total;
    const depth = Math.pow(t, DEPTH_EXPONENT);
    const dx = state.x * MAX_SHIFT * depth;
    const dy = state.y * MAX_SHIFT * depth;
    const scale = 1 - Math.hypot(state.x, state.y) * 0.03 * depth;

    gsap.set(ring, { x: dx, y: dy, scale });

    const lx = 34 - state.x * SPECULAR_SHIFT;
    const ly = 30 - state.y * SPECULAR_SHIFT;
    ring.style.backgroundPosition = `${lx.toFixed(1)}% ${ly.toFixed(1)}%`;
  });

  const px = (state.x * MAX_SHIFT).toFixed(1).padStart(5, ' ');
  const py = (state.y * MAX_SHIFT).toFixed(1).padStart(5, ' ');
  offsetEl.textContent = `${px} / ${py}`;

  requestAnimationFrame(tick);
}

requestAnimationFrame(tick);
