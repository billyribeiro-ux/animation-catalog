/**
 * Diagonal curtain part: two matte panels aligned on a true 45-degree axis slide toward
 * opposite viewport corners on scroll to reveal a crisp central photograph.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.0; // seconds the diagonal panels lag behind scroll
const INITIAL_SLIT_PX = 24; // subtle initial half-gap in px so the diagonal seam gleams on load
const START_SCALE = 1.1; // initial inner image scale before panels clear
const END_SCALE = 1.0; // settled final image scale
// ---------------------------------------------------------------------------------------------

const panelTop = document.querySelector('[data-panel-top]');
const panelBottom = document.querySelector('[data-panel-bottom]');
const photo = document.querySelector('[data-photo]');
const scrim = document.querySelector('[data-scrim]');
const copyTL = document.querySelector('[data-tl]');
const copyBR = document.querySelector('[data-br]');
const revealed = document.querySelector('[data-revealed]');
const readout = document.querySelector('[data-angle-readout]');

const state = { progress: 0 };

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function maxClearancePx() {
  // Perpendicular distance from viewport center to the farthest corner along a 45-deg normal
  const halfDiag = (window.innerWidth + window.innerHeight) / (2 * Math.SQRT2);
  return halfDiag + 48;
}

function apply(raw) {
  const p = Math.max(0, Math.min(1, raw));
  const open = easeInOutCubic(p);
  const travel = INITIAL_SLIT_PX + (maxClearancePx() - INITIAL_SLIT_PX) * open;

  panelTop.style.transform = `translateY(${(-travel).toFixed(2)}px)`;
  panelBottom.style.transform = `translateY(${travel.toFixed(2)}px)`;

  const scale = START_SCALE + (END_SCALE - START_SCALE) * open;
  photo.style.transform = `scale(${scale.toFixed(4)})`;

  const cornerFade = Math.max(0, 1 - p * 1.9);
  const cornerShift = p * 90;
  copyTL.style.opacity = String(cornerFade);
  copyTL.style.transform = `translate(${(-cornerShift).toFixed(1)}px, ${(-cornerShift).toFixed(1)}px)`;
  copyBR.style.opacity = String(cornerFade);
  copyBR.style.transform = `translate(${cornerShift.toFixed(1)}px, ${cornerShift.toFixed(1)}px)`;

  const revealIn = Math.max(0, Math.min(1, (p - 0.65) / 0.32));
  scrim.style.opacity = String(revealIn);
  revealed.style.opacity = String(revealIn);
  revealed.style.transform = `translateY(${((1 - revealIn) * 18).toFixed(1)}px)`;

  const pct = Math.round(4 + open * 96);
  readout.textContent = `GAP ${String(pct).padStart(3, '0')}%`;
}

gsap.set(photo, { scale: START_SCALE });
apply(0);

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
    onUpdate: () => apply(state.progress),
  },
  0
);

window.addEventListener('resize', () => apply(state.progress));
