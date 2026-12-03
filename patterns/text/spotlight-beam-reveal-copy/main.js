/**
 * Spotlight Beam Reveal Copy.
 * A warm diagonal spotlight sweeps steadily across matte dark-on-dark editorial copy by
 * animating a shared CSS custom property that drives both the volumetric background light
 * shaft and a diagonal gradient mask on the illuminated twin text layer.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SWEEP_DURATION = 3.2; // seconds for one full steady pass across the copy
const BEAM_START = 10; // starting horizontal percentage of the diagonal beam center
const BEAM_END = 92; // ending horizontal percentage of the diagonal beam center
const WARMUP = 0.35; // seconds offset on load so the beam immediately illuminates text
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const dot = document.querySelector('[data-dot]');
const readout = document.querySelector('[data-readout]');

function render(now) {
  const progress = ((now + WARMUP) % SWEEP_DURATION) / SWEEP_DURATION;
  const beam = BEAM_START + (BEAM_END - BEAM_START) * progress;

  stage.style.setProperty('--beam', `${beam.toFixed(2)}%`);
  dot.style.left = `${(progress * 100).toFixed(2)}%`;
  readout.textContent = `${String(Math.round(progress * 100)).padStart(3, '0')}%`;
}

render(0);

function frame(ms) {
  render(ms / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
