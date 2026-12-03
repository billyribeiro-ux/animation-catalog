/**
 * Font optical size breathe.
 *
 * Continuously breathes Inter's native variable optical-size axis (`opsz` 14–32) between
 * sturdy caption forms and refined display forms, paired with optical tracking and counter-phase
 * comparison copy so both ends of the axis remain readable in motion.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const OPSZ_MIN = 14; // Inter caption optical size minimum
const OPSZ_MAX = 32; // Inter display optical size maximum
const BREATHE_SEC = 3.0; // seconds for a complete caption -> display -> caption breath
const WEIGHT_CAPTION = 760; // sturdier weight paired with caption optical size
const WEIGHT_DISPLAY = 200; // refined light display weight paired with display optical size
// ---------------------------------------------------------------------------------------------

const primary = document.querySelector('[data-primary]');
const secondary = document.querySelector('[data-secondary]');
const modeLabel = document.querySelector('[data-mode]');
const opszOut = document.querySelector('[data-opsz]');
const trackOut = document.querySelector('[data-track]');
const rail = document.querySelector('[data-rail]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const startMs = performance.now();

function update(elapsedSec) {
  const t = 0.5 - 0.5 * Math.cos((elapsedSec * Math.PI * 2) / BREATHE_SEC);
  const opsz = OPSZ_MIN + (OPSZ_MAX - OPSZ_MIN) * t;
  const wght = WEIGHT_CAPTION + (WEIGHT_DISPLAY - WEIGHT_CAPTION) * t;
  const tracking = 0.03 - 0.085 * t;

  primary.style.fontVariationSettings = `'opsz' ${opsz.toFixed(2)}, 'wght' ${wght.toFixed(1)}`;
  primary.style.letterSpacing = `${tracking.toFixed(4)}em`;

  // Counter-phase optical size on the secondary editorial block.
  const inv = 1 - t;
  const invOpsz = OPSZ_MIN + (OPSZ_MAX - OPSZ_MIN) * inv;
  const invWght = 640 - 300 * inv;
  secondary.style.fontVariationSettings = `'opsz' ${invOpsz.toFixed(2)}, 'wght' ${invWght.toFixed(1)}`;
  secondary.style.letterSpacing = `${(0.02 - 0.045 * inv).toFixed(4)}em`;

  opszOut.textContent = opsz.toFixed(1);
  trackOut.textContent = `${tracking >= 0 ? '+' : ''}${tracking.toFixed(3)}em`;
  modeLabel.textContent = t < 0.35 ? 'Caption Form' : t > 0.65 ? 'Display Form' : 'Optical Transition';
  rail.style.transform = `scaleX(${t.toFixed(4)})`;
}

update(0);

if (!reduced) {
  gsap.ticker.add(() => {
    update((performance.now() - startMs) / 1000);
  });
}
