/**
 * Orbital Ring Tilt.
 *
 * Three concentric 3D rings tilt smoothly from near edge-on foreshortening to a clear
 * face-on orbital diagram as scroll progresses, with staggered precession angles and
 * orbital Z-rotation per ring.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.85; // seconds the rings lag behind scroll
const START_TILT_X = [81, 77, 73]; // starting edge-on pitch per ring (outer, mid, inner)
const START_TILT_Y = [-14, 10, -8]; // starting yaw offset per ring for depth separation
const SPIN_Z_DEG = [72, -128, 196]; // orbital rotation across the scroll track per ring
// ---------------------------------------------------------------------------------------------

const rings = [...document.querySelectorAll('[data-ring]')];
const core = document.querySelector('[data-core]');
const incEl = document.querySelector('[data-inc]');
const aspectEl = document.querySelector('[data-aspect]');

// Apply starting edge-on pose before building the scrubbed timeline.
rings.forEach((ring, i) => {
  gsap.set(ring, {
    rotateX: START_TILT_X[i],
    rotateY: START_TILT_Y[i],
    rotateZ: i * 24 - 18,
    scale: 1.06 - i * 0.02,
  });
});
gsap.set(core, { scale: 1.15 });

const state = { progress: 0 };

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

rings.forEach((ring, i) => {
  timeline.to(
    ring,
    {
      rotateX: 0,
      rotateY: 0,
      rotateZ: i * 24 - 18 + SPIN_Z_DEG[i],
      scale: 1,
      ease: 'power1.inOut',
    },
    0,
  );
});

timeline.to(core, { scale: 0.9, ease: 'power1.inOut' }, 0);

timeline.to(
  state,
  {
    progress: 1,
    ease: 'none',
    onUpdate() {
      const p = state.progress;
      const deg = START_TILT_X[0] * (1 - p);
      incEl.textContent = `${deg.toFixed(1).padStart(4, '0')}°`;
      if (p < 0.25) aspectEl.textContent = 'EDGE-ON';
      else if (p < 0.78) aspectEl.textContent = 'OBLIQUE';
      else aspectEl.textContent = 'FACE-ON';
    },
  },
  0,
);
