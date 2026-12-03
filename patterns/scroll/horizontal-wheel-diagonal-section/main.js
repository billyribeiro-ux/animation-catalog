/**
 * Vertical wheel / scroll input driving diagonal travel across a tilted gallery section.
 *
 * ScrollTrigger measures an untransformed full-height spacer track while the gallery rig inside
 * the fixed stage is rotated to TILT_DEG. Translating the strip along its rotated local X axis
 * moves every plate smoothly along the exact diagonal line without fighting native vertical scroll.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.85; // seconds the diagonal strip lags behind vertical wheel/scroll input
const TILT_DEG = -14; // gallery incline angle in degrees
const GHOST_PARALLAX = 0.42; // relative speed of the background typographic ribbon
const EDGE_MARGIN_RATIO = 0.28; // viewport-width offset framing the first and last plates
// ---------------------------------------------------------------------------------------------

const rig = document.querySelector('[data-rig]');
const strip = document.querySelector('[data-strip]');
const ghost = document.querySelector('[data-ghost]');
const tiltReadout = document.querySelector('[data-tilt]');
const activeReadout = document.querySelector('[data-active]');
const fillEl = document.querySelector('[data-fill]');
const cards = [...document.querySelectorAll('.plate-card')];

gsap.set(rig, { rotation: TILT_DEG });
tiltReadout.textContent = `${TILT_DEG < 0 ? '−' : '+'}${Math.abs(TILT_DEG)}°`;

const state = { progress: 0 };
let startX = 0;
let endX = 0;

function computeBounds() {
  const stripWidth = strip.scrollWidth;
  const firstCardWidth = cards[0] ? cards[0].offsetWidth : 330;
  const edgeAnchor = window.innerWidth * EDGE_MARGIN_RATIO;
  // Position card 1 near lower-left along the diagonal at scroll 0, and card N near upper-right at scroll 1.
  startX = -edgeAnchor - firstCardWidth * 0.5;
  endX = -(stripWidth - edgeAnchor - firstCardWidth * 0.5);
}

function renderDiagonal(progress) {
  const x = startX + (endX - startX) * progress;
  const travel = endX - startX;
  const ghostX = -650 + travel * GHOST_PARALLAX * progress;

  gsap.set(strip, { x });
  gsap.set(ghost, { x: ghostX });
  gsap.set(fillEl, { scaleX: progress });

  const activeIndex = Math.min(cards.length, Math.max(1, Math.round(progress * (cards.length - 1)) + 1));
  activeReadout.textContent = `${String(activeIndex).padStart(2, '0')} / ${String(cards.length).padStart(2, '0')}`;
}

computeBounds();
renderDiagonal(0);

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

timeline.to(
  state,
  {
    progress: 1,
    onUpdate: () => renderDiagonal(state.progress),
  },
  0
);

window.addEventListener('resize', () => {
  computeBounds();
  renderDiagonal(state.progress);
  ScrollTrigger.refresh();
});
