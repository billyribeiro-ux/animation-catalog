/**
 * Font italic slant oscillate.
 *
 * Smoothly oscillates display lines between upright roman (0deg) and italic oblique (-16deg).
 * Because the vendored variable fonts ship without a dedicated slnt/ital axis, the slant is
 * driven by a continuous skewX transform paired with variable font-weight modulation.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const MAX_SLANT = 16; // degrees of italic obliquing at peak slant
const CYCLE_SEC = 3.2; // seconds for a full roman -> italic -> roman oscillation
const LINE_PHASE = 0.52; // radians of phase lag between successive lines
const WEIGHT_ROMAN = 420; // variable weight at upright roman posture
const WEIGHT_ITALIC = 640; // variable weight at full oblique posture
// ---------------------------------------------------------------------------------------------

const lines = [...document.querySelectorAll('[data-slant-line]')];
const angleOut = document.querySelector('[data-angle]');
const fill = document.querySelector('[data-fill]');
const thumb = document.querySelector('[data-thumb]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const startMs = performance.now();

function applyState(elapsedSec) {
  const omega = (Math.PI * 2) / CYCLE_SEC;

  lines.forEach((line, index) => {
    const wave = 0.5 - 0.5 * Math.cos(elapsedSec * omega - index * LINE_PHASE);
    const angle = -wave * MAX_SLANT;
    const isSerif = line.classList.contains('serif');
    const minW = isSerif ? 400 : WEIGHT_ROMAN;
    const maxW = isSerif ? 700 : WEIGHT_ITALIC;
    const weight = Math.round(minW + (maxW - minW) * wave);

    line.style.transform = `skewX(${angle.toFixed(2)}deg) translateX(${(wave * 18).toFixed(1)}px)`;
    line.style.fontVariationSettings = isSerif
      ? `'wght' ${weight}`
      : `'wght' ${weight}, 'wdth' ${(112 - wave * 8).toFixed(1)}`;
  });

  const leadWave = 0.5 - 0.5 * Math.cos(elapsedSec * omega);
  const leadAngle = leadWave * MAX_SLANT;
  angleOut.textContent = `${leadAngle > 0.05 ? '−' : ''}${leadAngle.toFixed(1)}°`;
  fill.style.transform = `scaleX(${leadWave.toFixed(4)})`;
  thumb.style.left = `${(leadWave * 100).toFixed(2)}%`;
}

applyState(0.15);

if (!reduced) {
  gsap.ticker.add(() => {
    const elapsed = (performance.now() - startMs) / 1000 + 0.15;
    applyState(elapsed);
  });
}
