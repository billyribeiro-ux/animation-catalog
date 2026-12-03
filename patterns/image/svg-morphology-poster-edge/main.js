/**
 * SVG Morphology Poster Edge.
 * Scrubs paired <feMorphology> dilate and erode radii on scroll, taking their difference to
 * carve black contour ink lines and multiplying them onto discrete posterized tone bands.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.65; // seconds the print pass lags behind scroll
const MIN_RADIUS = 0.8; // fine etching kernel radius at scroll 0
const MAX_RADIUS = 8.4; // bold woodblock kernel radius at scroll 1
const MIN_INK_GAIN = 2.6; // edge contrast gain at fine etching
const MAX_INK_GAIN = 4.8; // edge contrast gain at heavy woodblock
const TONE_TABLES = [
  { label: '6 tones', pass: 'PASS 01 · FINE ETCH', table: '0.06 0.24 0.44 0.64 0.82 0.96' },
  { label: '4 tones', pass: 'PASS 02 · SILKSCREEN', table: '0.08 0.36 0.68 0.95' },
  { label: '3 tones', pass: 'PASS 03 · WOODBLOCK', table: '0.08 0.52 0.95' },
];
// ---------------------------------------------------------------------------------------------

const mDilate = document.querySelector('#m-dilate');
const mErode = document.querySelector('#m-erode');
const pR = document.querySelector('#p-r');
const pG = document.querySelector('#p-g');
const pB = document.querySelector('#p-b');
const edgeInk = document.querySelector('#edge-ink');

const radiusOut = document.querySelector('[data-radius]');
const levelsOut = document.querySelector('[data-levels]');
const gainOut = document.querySelector('[data-gain]');
const passBadge = document.querySelector('[data-pass]');
const steps = [...document.querySelectorAll('[data-step]')];

let lastStage = -1;

function applyPass(progress) {
  const t = Math.max(0, Math.min(1, progress));
  const radius = MIN_RADIUS + (MAX_RADIUS - MIN_RADIUS) * t;
  const gain = MIN_INK_GAIN + (MAX_INK_GAIN - MIN_INK_GAIN) * t;

  mDilate.setAttribute('radius', radius.toFixed(2));
  mErode.setAttribute('radius', radius.toFixed(2));

  // Convert luminance of morphological difference into solid black ink lines on white.
  const rW = (-0.30 * gain).toFixed(3);
  const gW = (-0.59 * gain).toFixed(3);
  const bW = (-0.11 * gain).toFixed(3);
  const row = `${rW} ${gW} ${bW} 0 1`;
  edgeInk.setAttribute('values', `${row}  ${row}  ${row}  0 0 0 0 1`);

  const stage = t < 0.33 ? 0 : t < 0.72 ? 1 : 2;
  if (stage !== lastStage) {
    lastStage = stage;
    const spec = TONE_TABLES[stage];
    pR.setAttribute('tableValues', spec.table);
    pG.setAttribute('tableValues', spec.table);
    pB.setAttribute('tableValues', spec.table);
    levelsOut.textContent = spec.label;
    passBadge.textContent = spec.pass;
    steps.forEach((el, i) => el.classList.toggle('is-active', i === stage));
  }

  radiusOut.textContent = `${radius.toFixed(1)} px`;
  gainOut.textContent = `${gain.toFixed(1)}×`;
}

const state = { progress: 0 };
applyPass(0);

gsap.to(state, {
  progress: 1,
  ease: 'none',
  duration: 1,
  onUpdate: () => applyPass(state.progress),
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});
