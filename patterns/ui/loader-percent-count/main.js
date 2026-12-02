/**
 * Percentage counting up beside a determinate progress bar.
 *
 * A single GSAP timeline tweens a numeric progress object from 0 to 100 in a continuous loop,
 * updating the tabular percentage readout, the bar scaleX, the frame counter and the active
 * pipeline stage in lockstep.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const CYCLE_DURATION = 3.2; // seconds to count from 0% to 100%
const HOLD_DURATION = 0.8; // seconds to hold at 100% before restarting
const TOTAL_FRAMES = 240;
const TOTAL_GB = 1.48;
const STAGES = [
  { at: 0, label: 'Compiling lightmaps' },
  { at: 28, label: 'Tracing reflections' },
  { at: 62, label: 'Packing 4K textures' },
  { at: 92, label: 'Finalizing container' },
  { at: 100, label: 'Export complete' },
];
// ---------------------------------------------------------------------------------------------

const fill = document.querySelector('[data-fill]');
const bar = document.querySelector('[data-bar]');
const valueEl = document.querySelector('[data-value]');
const stageEl = document.querySelector('[data-stage]');
const framesEl = document.querySelector('[data-frames]');
const sizeEl = document.querySelector('[data-size]');

const state = { pct: 0 };

function render() {
  const pct = Math.round(state.pct);
  const ratio = state.pct / 100;
  valueEl.textContent = String(pct).padStart(2, '0');
  bar.setAttribute('aria-valuenow', String(pct));
  gsap.set(fill, { scaleX: ratio });

  const frame = Math.round(ratio * TOTAL_FRAMES);
  framesEl.textContent = `${String(frame).padStart(3, '0')} / ${TOTAL_FRAMES} frames`;
  sizeEl.textContent = `${(ratio * TOTAL_GB).toFixed(2)} / ${TOTAL_GB.toFixed(2)} GB`;

  let currentStage = STAGES[0].label;
  for (const s of STAGES) {
    if (pct >= s.at) currentStage = s.label;
  }
  stageEl.textContent = currentStage;
}

const tl = gsap.timeline({ repeat: -1, repeatDelay: HOLD_DURATION });
tl.fromTo(
  state,
  { pct: 0 },
  {
    pct: 100,
    duration: CYCLE_DURATION,
    ease: 'power1.inOut',
    onUpdate: render,
  }
);

render();
