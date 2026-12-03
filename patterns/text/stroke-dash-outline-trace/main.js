/**
 * Stroke-dash outline trace: large geometric SVG display letter contours are traced continuously
 * by paired glowing halo and bright filament stroke-dashoffset beams.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const BEAM_RATIO = 0.24; // share of each contour occupied by one glowing beam
const BEAM_COUNT = 2; // beams spaced evenly around every outer letter contour
const ORBIT_DURATION = 3.6; // seconds for a beam to complete one full contour loop
const LETTER_PHASE = 0.22; // starting phase offset between neighboring letters (0..1)
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const traces = [...document.querySelectorAll('[data-trace]')];

traces.forEach((path) => {
  const index = Number(path.dataset.trace);
  const length = path.getTotalLength();
  const isCounter = index === 4;
  const count = isCounter ? 1 : BEAM_COUNT;
  const segment = length / count;
  const beam = Math.max(36, segment * (isCounter ? 0.38 : BEAM_RATIO * count));
  const gap = Math.max(24, segment - beam);
  const startOffset = -(index * LETTER_PHASE * length);

  // Set dasharray/dashoffset strictly from script so no CSS rule overrides presentation state.
  gsap.set(path, {
    strokeDasharray: `${beam.toFixed(1)} ${gap.toFixed(1)}`,
    strokeDashoffset: startOffset,
  });

  if (reduced) return;

  gsap.to(path, {
    strokeDashoffset: startOffset - length,
    duration: isCounter ? ORBIT_DURATION * 0.65 : ORBIT_DURATION,
    ease: 'none',
    repeat: -1,
  });
});
