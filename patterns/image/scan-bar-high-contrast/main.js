/**
 * Scan bar high contrast.
 *
 * A glowing vertical calibration bar tracks the pointer horizontally across the plate, revealing
 * a punchy high-contrast editorial grade to the left of the beam and a muted low-key matte LUT
 * to the right.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const INITIAL_SPLIT = 78; // starting horizontal percentage before pointer entry
const FOLLOW_DURATION = 0.28; // seconds the bar takes to glide to pointer X
const BAR_GLOW_PX = 36; // outer halo blur radius on the calibration laser
// ---------------------------------------------------------------------------------------------

const plate = document.querySelector('[data-plate]');
const pill = document.querySelector('[data-pill]');
const readout = document.querySelector('[data-readout]');
const scanBar = document.querySelector('.scan-bar');

scanBar.style.boxShadow = `0 0 10px 2px rgba(132, 236, 255, 0.95), 0 0 ${BAR_GLOW_PX}px 10px rgba(72, 206, 255, 0.5), 0 0 ${BAR_GLOW_PX * 2}px 18px rgba(48, 172, 255, 0.22)`;

const state = { split: INITIAL_SPLIT };

function applySplit() {
  const pct = Math.max(4, Math.min(96, state.split));
  plate.style.setProperty('--split', `${pct.toFixed(2)}%`);
  pill.textContent = `CAL ${String(Math.round(pct)).padStart(2, '0')}%`;
  readout.textContent = `${pct.toFixed(1)}%`;
}

const tweenSplit = gsap.quickTo(state, 'split', {
  duration: FOLLOW_DURATION,
  ease: 'power3.out',
  onUpdate: applySplit,
});

function moveToClientX(clientX) {
  const rect = plate.getBoundingClientRect();
  const pct = ((clientX - rect.left) / Math.max(1, rect.width)) * 100;
  tweenSplit(Math.max(4, Math.min(96, pct)));
}

plate.addEventListener('pointerenter', (event) => moveToClientX(event.clientX));
plate.addEventListener('pointermove', (event) => moveToClientX(event.clientX));

applySplit();
