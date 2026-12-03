/**
 * Architectural section cut: vertical scroll sweeps a live section-cut plane horizontally across
 * an elevation drawing, peeling back the concrete exterior facade via CSS clip-path to expose
 * interior structural layers and activate matching floor callouts.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.65; // seconds the section-cut plane lags behind scroll
const CUT_START_PCT = 10; // initial percentage of cutaway visible on load
const CUT_END_PCT = 94; // final percentage of cutaway revealed at bottom of scroll
const BUILDING_WIDTH_M = 28.4; // real-world span in meters mapped across the cut
// ---------------------------------------------------------------------------------------------

const cutaway = document.querySelector('[data-cutaway]');
const plane = document.querySelector('[data-plane]');
const planeTag = document.querySelector('[data-plane-tag]');
const cutLabel = document.querySelector('[data-cut-label]');
const depthEl = document.querySelector('[data-depth]');
const revealPctEl = document.querySelector('[data-reveal-pct]');
const callouts = [...document.querySelectorAll('[data-callout]')];

function render(progress) {
  const pct = CUT_START_PCT + (CUT_END_PCT - CUT_START_PCT) * progress;
  const rightInset = Math.max(0, 100 - pct);
  const meters = (pct / 100) * BUILDING_WIDTH_M;

  cutaway.style.clipPath = `inset(0 ${rightInset.toFixed(2)}% 0 0)`;
  plane.style.left = `${pct.toFixed(2)}%`;
  planeTag.textContent = `A–A · ${Math.round(pct)}%`;
  cutLabel.textContent = `SECTION PLANE X = ${meters.toFixed(1).padStart(4, '0')} M`;
  depthEl.textContent = `${meters.toFixed(1).padStart(4, '0')} m`;
  revealPctEl.textContent = `${Math.round(pct)}%`;

  const activeIdx = Math.min(callouts.length - 1, Math.floor(progress * callouts.length));
  callouts.forEach((node, idx) => node.classList.toggle('active', idx === activeIdx));
}

render(0);

const proxy = { progress: 0 };
gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
}).to(proxy, {
  progress: 1,
  duration: 1,
  ease: 'none',
  onUpdate() {
    render(proxy.progress);
  },
}, 0);
