/**
 * Kinetic bracket telemetry. Two opposing vertical drafting brackets expand symmetrically
 * outward from center on scroll, unclipping a technical title and subtitle while updating
 * live millimeter span and state telemetry readouts.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.65; // seconds the bracket motion lags behind scroll
const CLOSED_RATIO = 0.11; // half-width fraction when brackets are closed at scroll 0
const OPEN_RATIO = 0.49; // half-width fraction when brackets are fully expanded
const CLOSED_CLIP = 41; // horizontal clip inset percent at scroll 0
const MIN_MM = 96; // reported span in millimeters when closed
const MAX_MM = 740; // reported span in millimeters when open
// ---------------------------------------------------------------------------------------------

const box = document.querySelector('[data-box]');
const leftBracket = document.querySelector('[data-bracket-left]');
const rightBracket = document.querySelector('[data-bracket-right]');
const aperture = document.querySelector('[data-aperture]');
const fill = document.querySelector('[data-fill]');
const mmEl = document.querySelector('[data-mm]');
const pctEl = document.querySelector('[data-pct]');
const stateEl = document.querySelector('[data-state]');

const state = { progress: 0 };

function applyProgress(p) {
  const boxW = Math.max(320, box.clientWidth);
  const halfSpan = boxW * (CLOSED_RATIO + (OPEN_RATIO - CLOSED_RATIO) * p);
  const clipInset = CLOSED_CLIP * (1 - p);

  gsap.set(leftBracket, { x: -halfSpan });
  gsap.set(rightBracket, { x: halfSpan });
  gsap.set(aperture, {
    clipPath: `inset(0% ${clipInset.toFixed(2)}% 0% ${clipInset.toFixed(2)}%)`,
    letterSpacing: `${((1 - p) * 0.04).toFixed(3)}em`,
  });
  gsap.set(fill, { scaleX: 0.14 + p * 0.86 });

  const mm = Math.round(MIN_MM + (MAX_MM - MIN_MM) * p);
  mmEl.textContent = `${String(mm).padStart(3, '0')} MM`;
  pctEl.textContent = `${String(Math.round(p * 100)).padStart(3, '0')}%`;
  stateEl.textContent = p < 0.15 ? 'STANDBY' : p < 0.88 ? 'CALIBRATING' : 'LOCKED';
}

// Render exact scroll-0 composition synchronously before building the timeline.
applyProgress(0);

const tl = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

tl.to(state, {
  progress: 1,
  onUpdate: () => applyProgress(state.progress),
});

window.addEventListener('resize', () => applyProgress(state.progress));
