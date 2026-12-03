/**
 * Gradient Sweep Italic Serif.
 *
 * A warm editorial serif headline (styled with a 10-degree oblique skewX since the vendored
 * Lora face ships upright only) carries a clipped diagonal champagne-gold linear gradient
 * that sweeps slowly across its strokes in sync with an ambient warm light beam.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SWEEP_DURATION = 4.2; // seconds for the diagonal champagne highlight to cross the word
const START_PROGRESS = 0.16; // initial sheen offset so the golden highlight is active on load
const BEAM_TRAVEL_VW = 28; // horizontal travel range of the soft background light glow
const EASE = 'sine.inOut';
// ---------------------------------------------------------------------------------------------

const headline = document.querySelector('[data-headline]');
const beam = document.querySelector('[data-beam]');
const dot = document.querySelector('[data-dot]');
const phaseOut = document.querySelector('[data-phase]');

const sheen = { progress: START_PROGRESS };

function apply() {
  // Background-position runs from 92% (highlight on left edge) to 8% (highlight on right edge).
  const pos = 92 - sheen.progress * 84;
  headline.style.backgroundPosition = `${pos.toFixed(2)}% 50%`;

  const beamX = (sheen.progress - 0.5) * BEAM_TRAVEL_VW;
  gsap.set(beam, { x: `${beamX.toFixed(2)}vw` });

  const railWidth = dot.parentElement.clientWidth - dot.clientWidth;
  gsap.set(dot, { x: sheen.progress * railWidth });

  phaseOut.textContent = `SHEEN 118° · ${String(Math.round(sheen.progress * 100)).padStart(3, '0')}%`;
}

document.fonts.ready.then(() => {
  apply();
  const tween = gsap.fromTo(
    sheen,
    { progress: 0 },
    {
      progress: 1,
      duration: SWEEP_DURATION,
      ease: EASE,
      repeat: -1,
      yoyo: true,
      onUpdate: apply,
    }
  );
  tween.progress(START_PROGRESS);
  apply();
});
