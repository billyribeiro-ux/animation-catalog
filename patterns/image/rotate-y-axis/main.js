/**
 * Rotate Y axis: a two-sided exhibition plate pivots around its vertical center axis in 3D
 * perspective as the visitor scrolls. ScrollTrigger tracks an untransformed spacer so the
 * rotated element's changing bounding box never distorts the scrub range.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.9; // seconds the 3D turn lags behind the scroll
const START_ANGLE = 0; // starting rotateY angle in degrees
const END_ANGLE = 156; // ending rotateY angle in degrees (past 90deg onto reverse face)
const PERSPECTIVE_TILT_X = 6; // subtle X-axis pitch at peak turn for dimensional weight
// ---------------------------------------------------------------------------------------------

const plate = document.querySelector('[data-plate]');
const shadow = document.querySelector('[data-shadow]');
const sheenFront = document.querySelector('[data-sheen-front]');
const sheenBack = document.querySelector('[data-sheen-back]');
const titleA = document.querySelector('[data-title-a]');
const titleB = document.querySelector('[data-title-b]');
const degOut = document.querySelector('[data-deg]');
const needle = document.querySelector('[data-needle]');

const state = { angle: START_ANGLE };

// Explicit starting transforms before building the scrubbed timeline.
gsap.set(plate, { rotateY: START_ANGLE, rotateX: 0, z: 0 });
gsap.set(needle, { transformOrigin: '24px 24px', rotation: START_ANGLE });
gsap.set(titleA, { autoAlpha: 1, y: 0 });
gsap.set(titleB, { autoAlpha: 0, y: 14 });

function syncDerived() {
  const angle = state.angle;
  const rad = (angle * Math.PI) / 180;
  const cos = Math.abs(Math.cos(rad));
  const sin = Math.sin(rad);

  gsap.set(plate, {
    rotateY: angle,
    rotateX: sin * PERSPECTIVE_TILT_X,
    z: -Math.abs(sin) * 60,
  });
  gsap.set(shadow, { scaleX: 0.25 + cos * 0.75, opacity: 0.35 + cos * 0.65 });
  gsap.set(sheenFront, { opacity: angle < 90 ? Math.max(0, sin) * 0.75 : 0 });
  gsap.set(sheenBack, { opacity: angle >= 90 ? Math.max(0, sin) * 0.75 : 0 });
  gsap.set(needle, { rotation: angle });
  degOut.textContent = `${String(Math.round(angle)).padStart(3, '0')}°`;
}

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

timeline
  .to(state, { angle: END_ANGLE, duration: 1, ease: 'none', onUpdate: syncDerived }, 0)
  .to(titleA, { autoAlpha: 0, y: -12, duration: 0.18, ease: 'power2.in' }, 0.45)
  .to(titleB, { autoAlpha: 1, y: 0, duration: 0.22, ease: 'power2.out' }, 0.62);

syncDerived();
