/**
 * Reveal Clip Sides: two synchronized layers of the same photograph advance inward from the
 * left and right edges toward the vertical center axis as the visitor scrolls, meeting
 * seamlessly at 50% with zero center seam.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.8; // seconds the clip reveal lags behind scroll
const INITIAL_OPEN = 14; // percentage already revealed from each side at scroll 0
const CENTER_OVERLAP = 0.25; // tiny percentage past 50% so the two halves join with no seam
const INNER_SCALE = 1.07; // subtle synchronized scale that relaxes to 1 as the halves meet
const TRACK_VH = 300; // scroll runway height in viewport heights
// ---------------------------------------------------------------------------------------------

const track = document.querySelector('[data-track]');
const halfLeft = document.querySelector('[data-half-left]');
const halfRight = document.querySelector('[data-half-right]');
const images = [...document.querySelectorAll('[data-img]')];
const edgeLeft = document.querySelector('[data-edge-left]');
const edgeRight = document.querySelector('[data-edge-right]');
const meterLeft = document.querySelector('[data-meter-left]');
const meterRight = document.querySelector('[data-meter-right]');
const readout = document.querySelector('[data-readout]');

track.style.height = `${TRACK_VH}vh`;

const state = {
  open: INITIAL_OPEN,
  scale: INNER_SCALE,
  edgeAlpha: 1,
};

function applyState() {
  const insetPct = Math.max(0, 100 - state.open);
  halfLeft.style.clipPath = `inset(0% ${insetPct.toFixed(3)}% 0% 0%)`;
  halfRight.style.clipPath = `inset(0% 0% 0% ${insetPct.toFixed(3)}%)`;

  const clampedEdge = Math.min(50, state.open);
  edgeLeft.style.left = `${clampedEdge.toFixed(3)}%`;
  edgeRight.style.right = `${clampedEdge.toFixed(3)}%`;
  edgeLeft.style.opacity = state.edgeAlpha.toFixed(3);
  edgeRight.style.opacity = state.edgeAlpha.toFixed(3);

  const meterScale = Math.min(1, clampedEdge / 50);
  gsap.set([meterLeft, meterRight], { scaleX: meterScale });
  gsap.set(images, { scale: state.scale, transformOrigin: '50% 50%' });

  const pct = Math.min(50, Math.round(state.open));
  readout.textContent = pct >= 50 ? '50% · 50% JOINED' : `${String(pct).padStart(2, '0')}% · ${String(pct).padStart(2, '0')}%`;
}

// Render initial scroll-0 state synchronously before constructing the timeline.
applyState();

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
  onUpdate: applyState,
});

timeline.to(state, { open: 50 + CENTER_OVERLAP, scale: 1, duration: 1, ease: 'none' }, 0);
timeline.to(state, { edgeAlpha: 0, duration: 0.14, ease: 'power1.out' }, 0.86);
