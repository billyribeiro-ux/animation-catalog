/**
 * Intersecting diagonal ticker bands counter-scrolling on scroll with subtle skew.
 *
 * Triggering on an untransformed scroll spacer avoids rotated-bounding-box drift. The two tilted
 * bands translate in opposite directions across scroll progress while combining a harmonic mid-run
 * shear with scroll-velocity skew for tactile kinetic inertia.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.55; // seconds the ticker translation lags behind scroll
const TRAVEL_PERCENT = 34; // horizontal distance each band counter-scrolls in xPercent
const PROGRESS_SKEW = 11; // peak harmonic skew in degrees through the mid-scroll crossing
const VELOCITY_SKEW = 8; // extra responsive shear added from live scroll velocity (degrees)
const PLATE_SHIFT = 36; // vertical parallax travel of the background print plate (px)
// ---------------------------------------------------------------------------------------------

const rowA = document.querySelector('[data-row="a"]');
const rowB = document.querySelector('[data-row="b"]');
const plate = document.querySelector('[data-plate]');
const posAEl = document.querySelector('[data-pos-a]');
const posBEl = document.querySelector('[data-pos-b]');
const shearEl = document.querySelector('[data-shear]');

const clamp = gsap.utils.clamp(-VELOCITY_SKEW, VELOCITY_SKEW);
let velocitySkew = 0;
let decayTween = null;

function render(progress) {
  const xA = -TRAVEL_PERCENT * progress;
  const xB = -TRAVEL_PERCENT * (1 - progress);
  const waveSkew = Math.sin(progress * Math.PI) * PROGRESS_SKEW;
  const totalSkew = waveSkew + velocitySkew;

  gsap.set(rowA, { xPercent: xA, skewX: -totalSkew });
  gsap.set(rowB, { xPercent: xB, skewX: totalSkew });
  gsap.set(plate, { y: -PLATE_SHIFT * progress });

  posAEl.textContent = `${Math.round(xA)}%`;
  posBEl.textContent = `${Math.round(xB)}%`;
  shearEl.textContent = `${totalSkew.toFixed(1)}°`;
}

// Establish clean starting layout outside the scrubbed timeline.
render(0);

const state = { progress: 0 };
gsap.to(state, {
  progress: 1,
  ease: 'none',
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      velocitySkew = clamp(self.getVelocity() / 320);
      if (decayTween) decayTween.kill();
      decayTween = gsap.to(
        { v: velocitySkew },
        {
          v: 0,
          duration: 0.45,
          ease: 'power2.out',
          onUpdate() {
            velocitySkew = this.targets()[0].v;
            render(state.progress);
          },
        },
      );
    },
  },
  onUpdate() {
    render(state.progress);
  },
});
