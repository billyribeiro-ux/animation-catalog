/**
 * Holographic foil tilt. A collectible card leans toward the pointer while three layers of
 * fake diffraction react to the same tilt: a rainbow gradient shifts its background position
 * under a color-dodge blend, a micro-line band texture slides to fake diffraction grooves,
 * and a white glint streak crosses opposite the lean. The card also floats gently so the
 * foil is never fully at rest.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const MAX_TILT_Y = 12;    // deg of lean left and right
const MAX_TILT_X = 10;    // deg of lean up and down
const FOLLOW = 0.75;      // seconds the tilt takes to catch up
const FOIL_RANGE = 46;    // % swing of the rainbow's background position
const BAND_SHIFT = 140;   // px the diffraction bands slide diagonally
const GLINT_TRAVEL = 130; // % of its own width the glint streak slides
const FLOAT_DRIFT = 8;    // px of the idle float
// ----------------------------------------------------------------------------------------------

const table = document.querySelector('[data-table]');
const card = document.querySelector('[data-card]');
const holo = document.querySelector('[data-holo]');
const spec = document.querySelector('[data-spec]');
const bands = document.querySelector('[data-bands]');
const glint = document.querySelector('[data-glint]');

const tiltX = gsap.quickTo(card, 'rotationX', { duration: FOLLOW, ease: 'power3.out' });
const tiltY = gsap.quickTo(card, 'rotationY', { duration: FOLLOW, ease: 'power3.out' });
const glintX = gsap.quickTo(glint, 'xPercent', { duration: FOLLOW, ease: 'power3.out' });

// Idle float: the card hangs as if held between two fingers.
gsap.to(card, { y: -FLOAT_DRIFT, rotationZ: 0.6, duration: 2.6, yoyo: true, repeat: -1, ease: 'sine.inOut' });

let bounds = null;
const measure = () => {
  bounds = table.getBoundingClientRect();
};
measure();
window.addEventListener('resize', measure);

window.addEventListener('pointermove', (event) => {
  if (!bounds) return;
  const nx = gsap.utils.clamp(-1, 1, ((event.clientX - bounds.left) / bounds.width) * 2 - 1);
  const ny = gsap.utils.clamp(-1, 1, ((event.clientY - bounds.top) / bounds.height) * 2 - 1);
  tiltY(nx * MAX_TILT_Y);
  tiltX(-ny * MAX_TILT_X);
  holo.style.backgroundPosition = 50 + nx * FOIL_RANGE + '% ' + (50 + ny * FOIL_RANGE) + '%';
  spec.style.backgroundPosition = '0px ' + ny * BAND_SHIFT + 'px';
  bands.style.backgroundPosition = '0px ' + ny * BAND_SHIFT * 0.4 + 'px';
  glintX(-nx * GLINT_TRAVEL);
  holo.style.opacity = String(0.42 + 0.24 * Math.sqrt(nx * nx + ny * ny * 0.5));
});

table.addEventListener('pointerleave', () => {
  tiltY(0);
  tiltX(0);
  glintX(0);
  holo.style.backgroundPosition = '50% 50%';
  spec.style.backgroundPosition = '0px 0px';
  bands.style.backgroundPosition = '0px 0px';
  holo.style.opacity = '0.55';
});
