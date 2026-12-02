/**
 * Bento Grid Reassembly: scattered bento tiles converge along custom entry vectors into a
 * tight locked grid at mid-scroll, hold steady across a central inspection plateau, then
 * disperse outward along distinct exit vectors as the section completes.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.65; // seconds the grid motion lags behind scroll
const HOLD_START = 0.36; // normalized scroll where convergence finishes
const HOLD_END = 0.64; // normalized scroll where exit dispersion begins
const ENTRY_VECTORS = [
  { x: -175, y: -65, rotation: -9, scale: 0.88 },
  { x: 20, y: -125, rotation: 7, scale: 0.86 },
  { x: 185, y: -70, rotation: 10, scale: 0.87 },
  { x: 110, y: 120, rotation: -6, scale: 0.88 },
];
const EXIT_VECTORS = [
  { x: -195, y: 85, rotation: 11, scale: 0.86 },
  { x: -35, y: -130, rotation: -8, scale: 0.85 },
  { x: 200, y: -45, rotation: -12, scale: 0.86 },
  { x: 125, y: 125, rotation: 7, scale: 0.87 },
];
// ---------------------------------------------------------------------------------------------

const bento = document.querySelector('[data-bento]');
const tiles = [...document.querySelectorAll('[data-tile]')];
const phaseEl = document.querySelector('[data-phase]');
const fillEl = document.querySelector('[data-fill]');
const pctEl = document.querySelector('[data-pct]');

// Set scattered initial pose synchronously so frame 0 renders scattered right away
tiles.forEach((tile, i) => {
  gsap.set(tile, { ...ENTRY_VECTORS[i], opacity: 0.9 });
});

function updateHUD(p) {
  const locked = p >= HOLD_START - 0.02 && p <= HOLD_END + 0.02;
  bento.classList.toggle('is-locked', locked);
  phaseEl.classList.toggle('is-locked', locked);

  if (p < HOLD_START - 0.02) {
    phaseEl.textContent = 'SCATTERED · CONVERGING';
  } else if (locked) {
    phaseEl.textContent = 'LOCKED · INSPECTION HOLD';
  } else {
    phaseEl.textContent = 'DISPERSING · EXIT';
  }

  gsap.set(fillEl, { scaleX: p });
  pctEl.textContent = `${String(Math.round(p * 100)).padStart(2, '0')}%`;
}

updateHUD(0);

const tl = gsap.timeline({
  defaults: { duration: 1 },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      updateHUD(self.progress);
    },
  },
});

// Phase 1: converge from scattered entry vectors into locked grid (0 -> HOLD_START)
tiles.forEach((tile, i) => {
  tl.fromTo(
    tile,
    { ...ENTRY_VECTORS[i], opacity: 0.9 },
    { x: 0, y: 0, rotation: 0, scale: 1, opacity: 1, ease: 'power2.out', duration: HOLD_START },
    0,
  );
});

// Phase 2: hold locked grid across HOLD_START -> HOLD_END, then disperse (HOLD_END -> 1)
tiles.forEach((tile, i) => {
  tl.to(
    tile,
    { ...EXIT_VECTORS[i], opacity: 0.88, ease: 'power2.in', duration: 1 - HOLD_END },
    HOLD_END,
  );
});
