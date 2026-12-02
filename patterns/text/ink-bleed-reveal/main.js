/**
 * Ink bleed reveal: drives an SVG filter chain (feTurbulence, feDisplacementMap,
 * feGaussianBlur, and an alpha-threshold feColorMatrix) so display serif type dries
 * from wet bleeding ink into crisp letterpress contours across cycling plates.
 */

// --- Tunables ---------------------------------------------------------------------------------
const MAX_BLUR = 12.5; // Gaussian blur stdDeviation at peak wet bleed
const MAX_DISPLACE = 72; // feDisplacementMap scale at peak fiber spread
const THRESHOLD_GAIN = 26; // alpha multiplier for crisp wet-ink edge thresholding
const THRESHOLD_BIAS_WET = -4.2; // softer bias when wet (spreads ink outward)
const THRESHOLD_BIAS_DRY = -12.0; // tighter bias when dry (sharp letterpress edge)
const CYCLE_SECONDS = 3.2; // full seconds per plate (bleed-in, sharpen, dissolve)
const PLATES = [
  { label: 'PLATE 01 · SUMI ABSORPTION', title: 'Wet Imprint' },
  { label: 'PLATE 02 · COTTON RAG', title: 'Carbon Proof' },
  { label: 'PLATE 03 · LETTERPRESS', title: 'Dry Edition' },
];
// ---------------------------------------------------------------------------------------------

const turbEl = document.querySelector('[data-turb]');
const dispEl = document.querySelector('[data-disp]');
const blurEl = document.querySelector('[data-blur]');
const threshEl = document.querySelector('[data-thresh]');
const titleEl = document.querySelector('[data-ink-title]');
const plateLabelEl = document.querySelector('[data-plate-label]');
const stateLabelEl = document.querySelector('[data-state-label]');
const readoutEl = document.querySelector('[data-readout]');
const fillEl = document.querySelector('[data-fill]');

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const startTime = performance.now();
let currentPlate = -1;

function smoothstep(x) {
  const c = Math.max(0, Math.min(1, x));
  return c * c * (3 - 2 * c);
}

function render(nowMs) {
  const elapsed = reduced ? 2.1 : Math.max(0, (nowMs - startTime) / 1000);
  const plateIndex = Math.floor(elapsed / CYCLE_SECONDS) % PLATES.length;
  const phase = (elapsed % CYCLE_SECONDS) / CYCLE_SECONDS;

  if (plateIndex !== currentPlate) {
    currentPlate = plateIndex;
    titleEl.textContent = PLATES[plateIndex].title;
    plateLabelEl.textContent = PLATES[plateIndex].label;
    turbEl.setAttribute('seed', String(11 + plateIndex * 17));
  }

  // wetness: 1 = soaked/bleeding ink, 0 = razor-sharp cured letterpress
  let wetness = 0;
  let stateText = 'DRY IMPRESSION';
  if (phase < 0.62) {
    const p = smoothstep(phase / 0.62);
    wetness = 1 - p;
    stateText = wetness > 0.35 ? 'WET BLEED' : 'ABSORBING';
  } else if (phase < 0.78) {
    wetness = 0;
    stateText = 'DRY IMPRESSION';
  } else {
    const p = smoothstep((phase - 0.78) / 0.22);
    wetness = p;
    stateText = 'INK BLOOM';
  }

  const blur = (MAX_BLUR * wetness).toFixed(2);
  const disp = (MAX_DISPLACE * wetness).toFixed(1);
  const freqX = (0.015 + 0.026 * wetness).toFixed(4);
  const freqY = (0.022 + 0.032 * wetness).toFixed(4);
  const bias = (THRESHOLD_BIAS_DRY + (THRESHOLD_BIAS_WET - THRESHOLD_BIAS_DRY) * wetness).toFixed(2);
  const opacity = (1 - Math.max(0, wetness - 0.88) * 1.8).toFixed(3);
  const scale = (1 + 0.055 * wetness).toFixed(4);

  turbEl.setAttribute('baseFrequency', `${freqX} ${freqY}`);
  dispEl.setAttribute('scale', disp);
  blurEl.setAttribute('stdDeviation', blur);
  threshEl.setAttribute(
    'values',
    `1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 ${THRESHOLD_GAIN} ${bias}`
  );

  titleEl.style.opacity = opacity;
  titleEl.style.transform = `scale(${scale})`;

  stateLabelEl.textContent = stateText;
  readoutEl.textContent = `BLUR ${blur} · DISP ${disp}`;
  fillEl.style.transform = `scaleX(${(1 - wetness).toFixed(3)})`;

  if (!reduced) requestAnimationFrame(render);
}

render(performance.now());
