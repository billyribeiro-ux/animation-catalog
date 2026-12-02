/**
 * SVG Pattern Reveal: a repeating <pattern> inside an SVG <mask> expands its tile radius
 * as scroll progresses, fusing from a halftone dot grid into a full-bleed image reveal.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.6; // seconds the pattern radius lags behind scroll
const MIN_RADIUS = 6; // starting dot radius in SVG units (tile is 40x40)
const MAX_RADIUS = 29; // radius >= 20 * sqrt(2) completely fills each 40x40 cell
// ---------------------------------------------------------------------------------------------

const dot = document.querySelector('[data-dot]');
const pctEl = document.querySelector('[data-pct]');
const radEl = document.querySelector('[data-rad]');
const fillEl = document.querySelector('[data-fill]');

const state = { progress: 0 };

function apply(p) {
  const r = MIN_RADIUS + (MAX_RADIUS - MIN_RADIUS) * p;
  dot.setAttribute('r', r.toFixed(2));
  const area = Math.min(100, Math.round(((Math.PI * r * r) / (40 * 40)) * 100));
  pctEl.textContent = `${String(area).padStart(2, '0')}%`;
  radEl.textContent = `${String(Math.round(r)).padStart(2, '0')}px`;
  gsap.set(fillEl, { scaleX: p });
}

apply(0);

gsap.to(state, {
  progress: 1,
  ease: 'none',
  onUpdate() {
    apply(state.progress);
  },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});
