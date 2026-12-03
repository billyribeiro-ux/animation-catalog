/**
 * Perspective book spread: a centered editorial hardcover open on a studio table turns its
 * right-hand leaf 180 degrees in true 3D perspective on scroll, with synchronized spine
 * shading and cast shadows across both base pages.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.55; // seconds the page turn lags behind scroll
const BASE_PITCH = 9; // resting rotateX tilt of the open book in degrees
const LIFT_PITCH = 3.5; // extra gentle pitch shift mid-turn for physical weight
const SHADOW_MAX = 0.85; // peak intensity of the cast page shadow mid-turn
// ---------------------------------------------------------------------------------------------

const book = document.querySelector('[data-book]');
const leaf = document.querySelector('[data-leaf]');
const shadowLeft = document.querySelector('[data-shadow-left]');
const shadowRight = document.querySelector('[data-shadow-right]');
const shadeFront = document.querySelector('[data-shade-front]');
const shadeBack = document.querySelector('[data-shade-back]');
const readout = document.querySelector('[data-readout]');

const state = { progress: 0 };

function applyTurn(p) {
  const angle = -180 * p;
  const rad = p * Math.PI;
  const midLift = Math.sin(rad);

  gsap.set(leaf, { rotateY: angle });
  gsap.set(book, {
    rotateX: BASE_PITCH + midLift * LIFT_PITCH,
    rotateZ: -0.6 * midLift,
  });

  // Front face catches darker oblique light as it rises from 0 to 90 deg; back face brightens 90 to 180 deg.
  const frontShade = p <= 0.5 ? Math.sin(p * Math.PI) * 0.65 : 0;
  const backShade = p > 0.5 ? Math.sin(p * Math.PI) * 0.55 : 0;
  gsap.set(shadeFront, { opacity: frontShade });
  gsap.set(shadeBack, { opacity: backShade });

  // Cast shadow sweeps across right page during first half, then left page during second half.
  const rightShadow = Math.max(0, Math.sin(Math.min(1, p * 2) * Math.PI)) * SHADOW_MAX;
  const leftShadow = p > 0.5 ? Math.sin(((p - 0.5) * 2) * Math.PI) * SHADOW_MAX : 0;
  gsap.set(shadowRight, { opacity: rightShadow });
  gsap.set(shadowLeft, { opacity: leftShadow });

  const degText = String(Math.round(p * 180)).padStart(3, '0');
  const spread = p < 0.5 ? 'SPREAD 042–043' : 'SPREAD 044–045';
  readout.textContent = `${spread} · ${degText}°`;
}

applyTurn(0);

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate() {
      applyTurn(state.progress);
    },
  },
});

timeline.to(state, {
  progress: 1,
  onUpdate: () => applyTurn(state.progress),
}, 0);
