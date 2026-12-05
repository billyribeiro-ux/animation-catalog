/**
 * Metallic medallion 3D tilt with diagonal specular glint.
 *
 * Tracks pointer coordinates across the medallion stage, tilts the embossed disc toward
 * the cursor, and sweeps a crisp diagonal specular highlight across its face. The engraved
 * face, ring, star and lettering sit on raised translateZ layers, so the tilt reads as real
 * parallax, and the glint rests off the face until the pointer sweeps it across.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const MAX_TILT = 40; // maximum rotateX / rotateY in degrees
const GLINT_TRAVEL = 110; // percent horizontal sweep of the diagonal specular highlight
const TILT_DURATION = 0.45; // seconds for tilt and glint interpolation
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const medallion = document.querySelector('[data-medallion]');
const glint = document.querySelector('[data-glint]');
const angleEl = document.querySelector('[data-angle]');

gsap.set(glint, { xPercent: -110, opacity: 0.55 }); // parked off the face until the pointer arrives

stage.addEventListener('pointermove', (event) => {
  const rect = stage.getBoundingClientRect();
  const nx = ((event.clientX - rect.left) / rect.width) * 2 - 1; // -1..1
  const ny = ((event.clientY - rect.top) / rect.height) * 2 - 1; // -1..1

  const rotX = -ny * MAX_TILT;
  const rotY = nx * MAX_TILT;
  const glintX = (nx * 0.75 + ny * 0.35) * GLINT_TRAVEL;

  gsap.to(medallion, {
    rotationX: rotX,
    rotationY: rotY,
    scale: 1.04,
    duration: TILT_DURATION,
    ease: 'power3.out',
    overwrite: 'auto',
  });

  gsap.to(glint, {
    xPercent: glintX,
    opacity: 1,
    duration: TILT_DURATION,
    ease: 'power2.out',
    overwrite: 'auto',
  });

  angleEl.textContent = `${Math.round(rotX)}° / ${Math.round(rotY)}°`;
});

stage.addEventListener('pointerleave', () => {
  gsap.to(medallion, {
    rotationX: 0,
    rotationY: 0,
    scale: 1,
    duration: 0.7,
    ease: 'power3.out',
  });
  gsap.to(glint, {
    xPercent: -110,
    opacity: 0.55,
    duration: 0.7,
    ease: 'power2.out',
  });
  angleEl.textContent = '0° / 0°';
});
