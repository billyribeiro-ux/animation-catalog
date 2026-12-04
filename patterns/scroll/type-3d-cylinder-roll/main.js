/**
 * Scroll-rolled headline cylinder.
 *
 * Five headline phrases are mounted on the faces of a CSS 3D drum. Each face is rotated
 * i × (360 / N) degrees around X, with the cylinder radius — half the face height over
 * tan(π / N) — held in its transform origin ("50% 50% -radius px"), so the ring closes
 * exactly and the faces orbit the centre instead of fanning in place. A scrubbed timeline
 * turns the drum through (N − 1) × step degrees, bringing every face to the front once in
 * order and settling on the last one. Five (odd) faces keep the mid-scroll frame on a face,
 * never on an edge.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const FACE_COUNT = 5; // phrases mounted on the drum
const SCRUB = 0.6; // seconds the roll lags behind the scroll
// ---------------------------------------------------------------------------------------------

const persp = document.querySelector('[data-persp]');
const drum = document.querySelector('[data-drum]');
const faces = Array.from(document.querySelectorAll('[data-mount]'));
const readout = document.querySelector('[data-face-readout]');

const STEP_ANGLE = 360 / FACE_COUNT; // angle between neighbouring faces
const TOTAL_ROLL = STEP_ANGLE * (FACE_COUNT - 1); // ends with the last face in front

// Mount every face on the rim; called again on resize so the radius follows the stage.
// GSAP composes transforms translate-first, so the radius must live in the transform origin:
// rotating each face around an axis displaced radius-px backward swings it around the ring,
// whose axis then sits at z = -radius in drum space. The drum must spin around that same
// axis (its origin moves there too), or the ring would precess instead of turning in place.
function mount() {
  const radius = persp.clientHeight / 2 / Math.tan(Math.PI / FACE_COUNT);
  gsap.set(drum, { transformOrigin: `50% 50% -${radius}px` });
  faces.forEach((face, index) => {
    gsap.set(face, { rotationX: index * STEP_ANGLE, transformOrigin: `50% 50% -${radius}px` });
  });
}
mount();

const timeline = gsap.timeline({
  defaults: { ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const active = gsap.utils.clamp(1, FACE_COUNT, Math.round(self.progress * (FACE_COUNT - 1)) + 1);
      readout.textContent = String(active).padStart(2, '0');
    },
  },
});

// Negative roll, so face 01 arrives first, then 02, and so on to the last.
timeline.to(drum, { rotationX: -TOTAL_ROLL, duration: 1 }, 0);

window.addEventListener('resize', mount);
