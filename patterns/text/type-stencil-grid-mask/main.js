/**
 * Type Stencil Grid Mask.
 *
 * A sliding aperture carries a counter-translated clone of the wordmark beneath a fine
 * horizontal and vertical louver grid. Because the inner clone shifts by the exact negative
 * X offset of the window, the sliced bars stay locked to the underlying glyphs while the
 * stencil window glides smoothly across the display title.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const WINDOW_RATIO = 0.34; // width of the sliding stencil mask as a fraction of the wordmark
const SWEEP_DURATION = 3.2; // seconds for one horizontal pass across the wordmark
const START_PROGRESS = 0.14; // initial cycle offset so the grid slices glyphs immediately on load
const EASE = 'sine.inOut'; // pacing curve across the horizontal scan
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const maskWindow = document.querySelector('[data-window]');
const maskInner = document.querySelector('[data-inner]');
const readout = document.querySelector('[data-readout]');
const tag = document.querySelector('[data-tag]');

let tween = null;
const state = { progress: START_PROGRESS };

function measureAndRun() {
  const stageWidth = stage.offsetWidth;
  const windowWidth = Math.round(stageWidth * WINDOW_RATIO);
  const maxTravel = Math.max(1, stageWidth - windowWidth);

  maskWindow.style.width = `${windowWidth}px`;
  maskInner.style.width = `${stageWidth}px`;

  const apply = () => {
    const x = state.progress * maxTravel;
    gsap.set(maskWindow, { x });
    gsap.set(maskInner, { x: -x });
    const pct = Math.round(state.progress * 100);
    readout.textContent = `X ${String(Math.round(x)).padStart(4, '0')} PX · ${String(pct).padStart(2, '0')}%`;
    tag.textContent = `SLICE · ${String(pct).padStart(3, '0')}`;
  };

  apply();

  if (tween) tween.kill();
  tween = gsap.fromTo(
    state,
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
}

document.fonts.ready.then(() => {
  measureAndRun();
  new ResizeObserver(measureAndRun).observe(stage);
});
