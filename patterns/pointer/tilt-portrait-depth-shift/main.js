/**
 * Portrait depth shift. The pointer tilts the whole framed portrait while its layers sit
 * on separate planes: the painting and matte counter the tilt at different rates, the
 * wooden frame barely moves, the glass reflections sweep across the front, the frame
 * shadow slides on the wall, and a warm wash drifts after the pointer in the background.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const MAX_YAW = 5;       // deg the whole frame yaws
const MAX_PITCH = 4;     // deg it pitches
const ART_SHIFT = 14;    // px the painting counters the tilt
const MAT_SHIFT = 9;     // px the matte counters
const FRAME_SHIFT = 3;   // px the wooden frame counters
const GLASS_TRAVEL = 20; // % the glass reflections sweep
const WASH_DRIFT = 26;   // px the wall light follows the pointer
// ---------------------------------------------------------------------------------------------

const portrait = document.querySelector('[data-portrait]');
const wash = document.querySelector('[data-wash]');
const shadow = document.querySelector('[data-shadow]');
const glass = document.querySelector('[data-glass]');

gsap.set('[data-mat]', { z: 10 });
gsap.set('[data-frame]', { z: 24 });
gsap.set('[data-glass]', { z: 36 });

const rotX = gsap.quickTo(portrait, 'rotationX', { duration: 0.9, ease: 'power2.out' });
const rotY = gsap.quickTo(portrait, 'rotationY', { duration: 0.9, ease: 'power2.out' });

const planes = [
  { el: document.querySelector('[data-art]'), kx: -ART_SHIFT, ky: -ART_SHIFT * 0.7 },
  { el: document.querySelector('[data-mat]'), kx: -MAT_SHIFT, ky: -MAT_SHIFT * 0.7 },
  { el: document.querySelector('[data-frame]'), kx: -FRAME_SHIFT, ky: -FRAME_SHIFT * 0.7 },
].map((p) => ({
  ...p,
  qx: gsap.quickTo(p.el, 'x', { duration: 0.9, ease: 'power2.out' }),
  qy: gsap.quickTo(p.el, 'y', { duration: 0.9, ease: 'power2.out' }),
}));

const washX = gsap.quickTo(wash, 'x', { duration: 1.2, ease: 'power2.out' });
const washY = gsap.quickTo(wash, 'y', { duration: 1.2, ease: 'power2.out' });
const shadowX = gsap.quickTo(shadow, 'x', { duration: 1.2, ease: 'power2.out' });

let nx = 0;
let ny = 0;
let sx = 0;
let sy = 0;

function steer(event) {
  const r = portrait.getBoundingClientRect();
  nx = Math.max(-1, Math.min(1, (event.clientX - (r.left + r.width / 2)) / (r.width / 2)));
  ny = Math.max(-1, Math.min(1, (event.clientY - (r.top + r.height / 2)) / (r.height / 2)));
  rotY(nx * MAX_YAW);
  rotX(-ny * MAX_PITCH);
  for (const p of planes) {
    p.qx(nx * p.kx);
    p.qy(ny * p.ky);
  }
  washX(nx * WASH_DRIFT);
  washY(ny * WASH_DRIFT * 0.7);
  shadowX(-nx * 22);
}
window.addEventListener('pointermove', steer);

function frame() {
  sx += (nx - sx) * 0.08;
  sy += (ny - sy) * 0.08;
  const px = (50 + sx * GLASS_TRAVEL).toFixed(1);
  const py = (50 + sy * GLASS_TRAVEL * 0.7).toFixed(1);
  glass.style.backgroundPosition = `${px}% ${py}%, ${px}% ${py}%`;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
