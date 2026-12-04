/**
 * Product tilt stage. The pointer's viewport position drives four coupled moves: the shoe
 * tilts in 3D, its contact shadow slides and squashes the opposite way, the warm backlight
 * drifts after the pointer, and a gloss highlight sweeps across the knit inside the SVG.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const MAX_YAW = 11;        // deg of rotateY at the screen edges
const MAX_PITCH = 7;       // deg of rotateX, top to bottom
const SHADOW_SHIFT = 70;   // px the contact shadow travels, opposite the tilt
const HALO_DRIFT = 30;     // px the warm backlight follows the pointer
const GLOSS_RANGE_X = 190; // px the gloss centre sweeps horizontally
const GLOSS_RANGE_Y = 110; // px the gloss centre sweeps vertically
const FOLLOW = 0.09;       // lerp for the gloss gradient per frame
// ---------------------------------------------------------------------------------------------

const tilt = document.querySelector('[data-tilt]');
const shadow = document.querySelector('[data-shadow]');
const halo = document.querySelector('[data-halo]');
const gloss = document.querySelector('[data-gloss]');

const rotX = gsap.quickTo(tilt, 'rotationX', { duration: 0.85, ease: 'power3.out' });
const rotY = gsap.quickTo(tilt, 'rotationY', { duration: 0.85, ease: 'power3.out' });
const shadowX = gsap.quickTo(shadow, 'x', { duration: 0.9, ease: 'power3.out' });
const shadowScale = gsap.quickTo(shadow, 'scaleX', { duration: 0.9, ease: 'power3.out' });
const shadowFade = gsap.quickTo(shadow, 'opacity', { duration: 0.9, ease: 'power3.out' });
const haloX = gsap.quickTo(halo, 'x', { duration: 1.1, ease: 'power2.out' });
const haloY = gsap.quickTo(halo, 'y', { duration: 1.1, ease: 'power2.out' });

let nx = 0;
let ny = 0;
let gx = 310;
let gy = 185;

function steer(event) {
  nx = (event.clientX / window.innerWidth) * 2 - 1;
  ny = (event.clientY / window.innerHeight) * 2 - 1;
  rotX(-ny * MAX_PITCH);
  rotY(nx * MAX_YAW);
  shadowX(-nx * SHADOW_SHIFT);
  shadowScale(1 - Math.abs(nx) * 0.18);
  shadowFade(0.9 - Math.abs(ny) * 0.22);
  haloX(nx * HALO_DRIFT);
  haloY(ny * HALO_DRIFT * 0.6);
}
window.addEventListener('pointermove', steer);

function frame() {
  gx += (310 + nx * GLOSS_RANGE_X - gx) * FOLLOW;
  gy += (185 + ny * GLOSS_RANGE_Y - gy) * FOLLOW;
  gloss.setAttribute('cx', gx.toFixed(1));
  gloss.setAttribute('cy', gy.toFixed(1));
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
